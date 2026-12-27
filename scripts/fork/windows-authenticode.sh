#!/usr/bin/env bash
# Authenticode for the Windows installer, with our own self-signed certificate (no commercial code-signing
# certificate: SmartScreen warns once, see FORK.md). Needs osslsigncode.
#
#   require-secrets                  fail clearly when the certificate secrets are missing
#   sign <dir> <version> <out.b64>   sign <dir>/lazyagents_<version>_x64-setup.exe in place, write its checksum and
#                                    the signature block (base64) to <out.b64>. Needs WINDOWS_PFX_BASE64 and
#                                    WINDOWS_PFX_PASSWORD. Used by the private signer only.
#   attach <dir> <version>           attach the base64 signature block in $AUTHENTICODE to the unsigned installer
#                                    and write its checksum. Needs no secret: the public publisher uses it.
#   verify <file.exe>                the signature covers the file and the signer is the expected certificate
set -euo pipefail

SUBJECT='CN=LazyAgents (self-signed)'
TIMESTAMP_URL='http://timestamp.digicert.com'

exe_path() { printf '%s/lazyagents_%s_x64-setup.exe' "$1" "$2"; }

write_checksum() {
  (cd "$(dirname "$1")" && sha256sum "$(basename "$1")" > "$(basename "$1").sha256")
}

verify() {
  local out status=0
  out=$(osslsigncode verify -in "$1" 2>&1) || status=$?
  if [[ $status -ne 0 ]]; then
    # Our own certificate is not in any trust store, so the chain may fail. The digest must still match.
    echo "::notice::osslsigncode verify exit $status (expected for a self-signed chain)"
  fi
  grep -qF "$SUBJECT" <<< "$out" || { echo "::error::Signer is not '$SUBJECT'" >&2; return 1; }
  local current calculated
  current=$(sed -n 's/^Current message digest *: *//p' <<< "$out" | head -1)
  calculated=$(sed -n 's/^Calculated message digest *: *//p' <<< "$out" | head -1)
  if [[ -z "$current" || "$current" != "$calculated" ]]; then
    echo "::error::The signature does not cover this file" >&2
    return 1
  fi
}

case "${1:-}" in
  require-secrets)
    for name in WINDOWS_PFX_BASE64 WINDOWS_PFX_PASSWORD; do
      if [[ -z "${!name:-}" ]]; then
        echo "::error::Missing secret $name. Set it on the private repository before signing the Windows installer." >&2
        exit 1
      fi
    done
    ;;
  sign)
    dir=$2 version=$3 out=$4
    bash "$0" require-secrets
    exe=$(exe_path "$dir" "$version")
    test -s "$exe"
    work=${RUNNER_TEMP:-$(mktemp -d)}
    pfx="$work/windows-signing.pfx"
    umask 077
    trap 'rm -f "$pfx"' EXIT
    printf %s "$WINDOWS_PFX_BASE64" | base64 -d > "$pfx"
    # osslsigncode never writes over a file: the installer moves aside and comes back signed.
    mv "$exe" "$exe.unsigned"
    if ! osslsigncode sign -pkcs12 "$pfx" -pass "$WINDOWS_PFX_PASSWORD" -h sha256 -n LazyAgents \
        -t "$TIMESTAMP_URL" -in "$exe.unsigned" -out "$exe"; then
      echo "::warning::Timestamp server unreachable: signing without a timestamp"
      rm -f "$exe"
      osslsigncode sign -pkcs12 "$pfx" -pass "$WINDOWS_PFX_PASSWORD" -h sha256 -n LazyAgents \
        -in "$exe.unsigned" -out "$exe"
    fi
    rm -f "$pfx"
    verify "$exe"
    # The public publisher rebuilds the signed file from the unsigned one and this block: prove it matches.
    osslsigncode extract-signature -in "$exe" -out "$exe.p7"
    # attach-signature checks the chain afterwards and exits non-zero for our self-signed one: the bytes still
    # come out right, and cmp/verify below are the checks that count.
    osslsigncode attach-signature -sigin "$exe.p7" -in "$exe.unsigned" -out "$exe.rebuilt" || true
    test -s "$exe.rebuilt"
    cmp "$exe" "$exe.rebuilt"
    base64 -w0 "$exe.p7" > "$out"
    rm -f "$exe.unsigned" "$exe.p7" "$exe.rebuilt"
    write_checksum "$exe"
    ;;
  attach)
    dir=$2 version=$3
    test -n "${AUTHENTICODE:-}"
    exe=$(exe_path "$dir" "$version")
    test -s "$exe"
    printf %s "$AUTHENTICODE" | base64 -d > "$exe.p7"
    # attach-signature checks the chain afterwards and exits non-zero for our self-signed one: the bytes still
    # come out right, and cmp/verify below are the checks that count.
    osslsigncode attach-signature -sigin "$exe.p7" -in "$exe" -out "$exe.signed" || true
    test -s "$exe.signed"
    mv "$exe.signed" "$exe"
    rm -f "$exe.p7"
    verify "$exe"
    write_checksum "$exe"
    ;;
  verify)
    verify "$2"
    ;;
  *)
    echo "Usage: $0 require-secrets|sign <dir> <version> <out.b64>|attach <dir> <version>|verify <file.exe>" >&2
    exit 2
    ;;
esac
