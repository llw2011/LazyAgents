#!/bin/sh
# Updates LazyAgents running natively on this Mac (lazyagents-server under launchd, `service install`) to a release
# of this fork (https://github.com/llw2011/LazyAgents), on demand only: nothing polls.
#
#   scripts/fork/update-native.sh [--version 0.0.1-beta.2] [--data ~/.lazyagents]
#                                 [--target darwin-arm64] [--keep 3] [--force] [--dry-run]
#
# Public releases need no access token. Local credentials are never read.
#
# 1. Finds the service (~/Library/LaunchAgents/com.llw.lazyagents.server.plist): the package it runs and its data folder.
# 2. Downloads the release's native.json and native.json.sig and checks the signature with this fork's updater key
#    (the same key as the desktop app's updates), then the package's SHA-256 from native.json.
# 3. Unpacks the package next to the current one (<root>/<version>), stops the service, copies the database folder
#    to <data>/backups/db-before-<version>-<time>, points the service at the new package and starts it.
# 4. Waits for /api/health. If it doesn't answer: stops it, puts the database copy back, points the service at the
#    previous package and starts that again (a rollback), and exits 1.
# 5. Once the new server answers, the runner this Mac installed from the script (~/.lazyagents-runner, launchd job
#    com.llw.lazyagents.runner) takes the new package's runner bundle and restarts (update_runner below).
#
# A folder the desktop app manages (<data>/managed-by says desktop-app) is left alone: the app updates its own copy.
set -eu

REPO="llw2011/LazyAgents"
LABEL="com.llw.lazyagents.server"
PUBKEY="dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IEQzOEE4QjkwOUU3NTAzNTIKUldSU0EzV2VrSXVLMDg1YzFFTzBaTkRtSlJ3c3pYTHhtZFhyckhTNFF0YUx0NTlrY016ckhBb24K"
VERSION=""
DATA=""
TARGET=""
KEEP=3
FORCE=0
DRY=0
HEALTH_WAIT=240

say() { printf '%s\n' "$*"; }
die() { printf 'update-native: %s\n' "$*" >&2; exit 1; }

while [ $# -gt 0 ]; do
  case "$1" in
    --version) VERSION="${2#v}"; shift 2 ;;
    --data) DATA="$2"; shift 2 ;;
    --target) TARGET="$2"; shift 2 ;;
    --keep) KEEP="$2"; shift 2 ;;
    --force) FORCE=1; shift ;;
    --dry-run) DRY=1; shift ;;
    -h|--help) sed -n '2,22p' "$0"; exit 0 ;;
    *) die "unknown option: $1 (see --help)" ;;
  esac
done

[ "$(uname -s)" = "Darwin" ] || die "this script updates the launchd service on macOS"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
[ -f "$PLIST" ] || die "no service at $PLIST: install one first (lazyagents-server service install)"

plist_get() { /usr/bin/plutil -extract "$1" raw -o - "$PLIST" 2>/dev/null || true; }
LAUNCHER=$(plist_get ProgramArguments.0)
[ -n "$LAUNCHER" ] || die "can't read ProgramArguments from $PLIST"
if [ -z "$DATA" ]; then
  i=1
  while :; do
    arg=$(plist_get "ProgramArguments.$i")
    [ -n "$arg" ] || break
    if [ "$arg" = "--data" ]; then DATA=$(plist_get "ProgramArguments.$((i + 1))"); break; fi
    i=$((i + 1))
  done
fi
[ -n "$DATA" ] || DATA="$HOME/.lazyagents"
case "$DATA" in "~"/*) DATA="$HOME/${DATA#\~/}" ;; esac
[ -d "$DATA" ] || die "data folder $DATA isn't there"

if [ -f "$DATA/managed-by" ] && grep -q '^desktop-app' "$DATA/managed-by" && [ "$FORCE" -ne 1 ]; then
  die "$DATA is managed by the desktop app (managed-by): update the app instead, or pass --force"
fi

# A service's folder says so, for the desktop app (which then only connects to it).
[ "$DRY" -eq 1 ] || [ -f "$DATA/managed-by" ] || printf 'launchd:%s\n' "$LABEL" > "$DATA/managed-by"

PKG=$(cd "$(dirname "$LAUNCHER")/.." && pwd -P)
ROOT=$(dirname "$PKG")
CURRENT=$(basename "$PKG")
BUN="$PKG/runtime/bun"
[ -x "$BUN" ] || die "the current package has no runtime/bun ($BUN)"

if [ -z "$TARGET" ]; then
  case "$(uname -m)" in
    arm64) TARGET=darwin-arm64 ;;
    x86_64) TARGET=darwin-x64 ;;
    *) die "unknown machine $(uname -m): pass --target" ;;
  esac
fi

# The release, through the GitHub API.
# Without --version: the newest v<semver> release, prereleases included (beta is the channel for now, and GitHub's
# releases/latest skips prereleases).
if [ -n "$VERSION" ]; then
  RELEASE_API="https://api.github.com/repos/$REPO/releases/tags/v$VERSION"
else
  RELEASE_API="https://api.github.com/repos/$REPO/releases?per_page=100"
fi

WORK=$(mktemp -d "${TMPDIR:-/tmp}/lazyagents-update.XXXXXX")
trap 'rm -rf "$WORK"' EXIT INT TERM

# Ignore curl's user config, including any saved headers and upload options.
api() {
  curl -q -fsSL --proto '=https' --proto-redir '=https' --retry 3 \
    -H 'X-GitHub-Api-Version: 2022-11-28' -H 'User-Agent: lazyagents-update-native' "$@"
}

say "Service:  $PLIST"
say "Package:  $PKG (version $CURRENT)"
say "Data:     $DATA"
say "Release:  $RELEASE_API"

cat > "$WORK/semver.ts" <<'TS'
import { readFileSync } from "node:fs";
// --- semver: begin (copied into update-native.sh) ---
const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/;

/** -1, 0 or 1 by semver precedence; null when either isn't a semver version. */
function compareVersions(a: string, b: string): number | null {
  const pa = SEMVER.exec(a.trim());
  const pb = SEMVER.exec(b.trim());
  if (!pa || !pb) return null;
  for (let i = 1; i <= 3; i++) {
    const x = Number(pa[i]);
    const y = Number(pb[i]);
    if (x !== y) return x < y ? -1 : 1;
  }
  const xs = pa[4] ? pa[4].split(".") : [];
  const ys = pb[4] ? pb[4].split(".") : [];
  if (!xs.length || !ys.length) return xs.length === ys.length ? 0 : xs.length ? -1 : 1;
  for (let i = 0; i < Math.max(xs.length, ys.length); i++) {
    const x = xs[i];
    const y = ys[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const xn = /^\d+$/.test(x);
    const yn = /^\d+$/.test(y);
    if (xn && yn) {
      if (Number(x) !== Number(y)) return Number(x) < Number(y) ? -1 : 1;
    } else if (xn !== yn) return xn ? -1 : 1;
    else if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/** The newest release's tag among `v<semver>` releases that aren't drafts; null without one. */
function newestRelease(releases: { tag_name?: unknown; draft?: unknown }[]): string | null {
  let best: string | null = null;
  for (const r of releases) {
    if (r.draft === true || typeof r.tag_name !== "string" || !r.tag_name.startsWith("v")) continue;
    if (compareVersions(r.tag_name, "0.0.0") === null) continue;
    if (best === null || (compareVersions(r.tag_name, best) ?? 0) > 0) best = r.tag_name;
  }
  return best;
}
// --- semver: end ---
const [cmd, a = "", b = ""] = process.argv.slice(2);
if (cmd === "newest") {
  const tag = newestRelease(JSON.parse(readFileSync(a, "utf8")));
  if (!tag) process.exit(1);
  console.log(tag);
} else {
  const c = compareVersions(a, b);
  if (c === null) process.exit(1);
  console.log(c);
}
TS

if ! api -H "Accept: application/vnd.github+json" -o "$WORK/release.json" "$RELEASE_API"; then
  die "couldn't read the public release for $REPO"
fi
if [ -z "$VERSION" ]; then
  TAG=$("$BUN" "$WORK/semver.ts" newest "$WORK/release.json") || die "$REPO has no v<version> release yet"
  say "Newest:   $TAG"
  api -H "Accept: application/vnd.github+json" -o "$WORK/release.json" \
    "https://api.github.com/repos/$REPO/releases/tags/$TAG" || die "couldn't read the release $TAG"
fi
# An asset's API address by its name (empty: the release has none).
asset() {
  "$BUN" -e 'const r = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const a = (r.assets ?? []).find((x) => x.name === process.argv[2]);
if (!a || !Number.isSafeInteger(a.id) || a.id < 1) process.exit(1);
console.log(a.id);' "$WORK/release.json" "$1"
}
download() {
  id=$(asset "$1") || die "the release has no $1"
  url="https://api.github.com/repos/$REPO/releases/assets/$id"
  api -H "Accept: application/octet-stream" -o "$WORK/$1" "$url" || die "couldn't download $1"
}

download native.json
download native.json.sig

cat > "$WORK/verify.ts" <<'TS'
import { createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";
// --- minisign-verify: begin (copied into update-native.sh) ---
const unwrap = (text: string): string => {
  const t = text.trim();
  if (t.startsWith("untrusted comment:")) return t;
  const decoded = Buffer.from(t, "base64").toString("utf8");
  if (!decoded.startsWith("untrusted comment:")) throw new Error("not a minisign file");
  return decoded;
};
const ed25519 = (raw: Buffer) =>
  createPublicKey({
    key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), raw]),
    format: "der",
    type: "spki",
  });

export function minisignVerify(pubkeyText: string, data: Uint8Array, sigText: string): boolean {
  const pubLines = unwrap(pubkeyText).split(/\r?\n/);
  const pk = Buffer.from(pubLines[1] ?? "", "base64");
  if (pk.length !== 42 || pk.subarray(0, 2).toString() !== "Ed") return false;
  const lines = unwrap(sigText).split(/\r?\n/);
  const sig = Buffer.from(lines[1] ?? "", "base64");
  if (sig.length !== 74) return false;
  const alg = sig.subarray(0, 2).toString();
  if (alg !== "Ed" && alg !== "ED") return false;
  if (!sig.subarray(2, 10).equals(pk.subarray(2, 10))) return false;
  const key = ed25519(pk.subarray(10));
  const message = alg === "ED" ? createHash("blake2b512").update(data).digest() : Buffer.from(data);
  if (!verify(null, message, key, sig.subarray(10))) return false;
  const trusted = (lines[2] ?? "").replace(/^trusted comment: /, "");
  const global = Buffer.from(lines[3] ?? "", "base64");
  return verify(null, Buffer.concat([sig.subarray(10), Buffer.from(trusted)]), key, global);
}
// --- minisign-verify: end ---
const [pub, file, sig] = process.argv.slice(2) as [string, string, string];
process.exit(minisignVerify(pub, readFileSync(file), readFileSync(sig, "utf8")) ? 0 : 1);
TS
"$BUN" "$WORK/verify.ts" "$PUBKEY" "$WORK/native.json" "$WORK/native.json.sig" ||
  die "native.json's signature doesn't match this fork's key: nothing changed"
say "Signature: good (this fork's updater key)"

field() {
  "$BUN" -e 'const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const f = m.files?.[process.argv[2]] ?? {};
const v = { version: m.version, name: f.name, sha256: f.sha256 }[process.argv[3]];
if (!v) process.exit(1);
console.log(v);' "$WORK/native.json" "$TARGET" "$1"
}
NEW=$(field version) || die "native.json names no version"
NAME=$(field name) || die "native.json has no package for $TARGET"
SHA=$(field sha256) || die "native.json has no SHA-256 for $TARGET"
case "$NAME" in */*|..*) die "bad package name in native.json: $NAME" ;; esac
[ -n "$VERSION" ] && [ "$NEW" != "$VERSION" ] && die "native.json says $NEW, not $VERSION"

if [ "$NEW" = "$CURRENT" ] && [ "$FORCE" -ne 1 ]; then
  say "Already on $NEW: nothing to do."
  exit 0
fi
# Never back to an older version unless asked for one (--version) or forced.
if [ -z "$VERSION" ] && [ "$FORCE" -ne 1 ] && [ "$("$BUN" "$WORK/semver.ts" compare "$NEW" "$CURRENT" 2>/dev/null)" = "-1" ]; then
  say "Already on $CURRENT, newer than the newest release ($NEW): nothing to do."
  exit 0
fi
say "Update:   $CURRENT -> $NEW ($NAME)"
if [ "$DRY" -eq 1 ]; then say "Dry run: stopping here."; exit 0; fi

download "$NAME"
GOT=$(/usr/bin/shasum -a 256 "$WORK/$NAME" | awk '{print $1}')
[ "$GOT" = "$SHA" ] || die "$NAME's SHA-256 is $GOT, native.json says $SHA: nothing changed"
say "SHA-256:  good"

mkdir -p "$WORK/x"
tar -xzf "$WORK/$NAME" -C "$WORK/x"
[ -x "$WORK/x/lazyagents/$NEW/bin/lazyagents-server" ] || die "the package doesn't hold lazyagents/$NEW/bin/lazyagents-server"
NEWPKG="$ROOT/$NEW"
if [ -e "$NEWPKG" ] && [ "$NEWPKG" != "$PKG" ]; then mv "$NEWPKG" "$NEWPKG.old.$$"; fi
if [ "$NEWPKG" = "$PKG" ]; then die "the new version's folder is the running one: use another --version, or remove it"; fi
mv "$WORK/x/lazyagents/$NEW" "$NEWPKG"
NEWLAUNCHER="$NEWPKG/bin/lazyagents-server"

DOMAIN="gui/$(id -u)"
replace_launcher() {
  service_plist=$1
  # Replacing an array element with plutil can insert it instead. Replace the complete array, preserving its tail.
  /usr/bin/plutil -extract ProgramArguments json -o "$WORK/service-arguments.json" "$service_plist"
  service_args=$("$BUN" -e 'const args = JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"));
if (!Array.isArray(args) || !args.length || args.some((arg) => typeof arg !== "string")) process.exit(1);
args[0] = process.argv[2];
console.log(JSON.stringify(args));' "$WORK/service-arguments.json" "$2") || die "invalid service arguments: nothing was stopped"
  /usr/bin/plutil -replace ProgramArguments -json "$service_args" "$service_plist"
}
lock_pid() {
  "$BUN" -e 'const fs = require("node:fs");
try {
  const { pid } = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
  if (!Number.isSafeInteger(pid) || pid <= 0) process.exit(1);
  console.log(pid);
} catch (error) {
  if (error.code !== "ENOENT") process.exit(1);
}' "$DATA/server.lock"
}
stop_service() {
  # Keep the PID even if shutdown removes its lock before the process has finished.
  pid=$(lock_pid) || die "can't read a valid PID from $DATA/server.lock: nothing was stopped"
  if ! launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null; then
    if launchctl print "$DOMAIN/$LABEL" >/dev/null 2>&1; then
      die "launchd could not stop $LABEL: the database was not touched"
    fi
  fi
  n=0
  while [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; do
    n=$((n + 1)); [ "$n" -gt 60 ] && die "the server didn't stop within 60 s"
    sleep 1
  done
  remaining=$(lock_pid) || die "can't read $DATA/server.lock after stopping: the database was not touched"
  if [ -n "$remaining" ] && kill -0 "$remaining" 2>/dev/null; then
    die "another process is using $DATA: the database was not touched"
  fi
}
start_service() { launchctl bootstrap "$DOMAIN" "$PLIST"; }
port_of() {
  p=""
  [ -f "$DATA/.env" ] && p=$(sed -n 's/^PORT=["'\'']*\([0-9]*\).*/\1/p' "$DATA/.env" | tail -1)
  printf '%s' "${p:-4310}"
}
healthy() {
  expected=$1
  port=$(port_of)
  n=0
  while [ "$n" -lt "$HEALTH_WAIT" ]; do
    if curl -fs --max-time 3 "http://127.0.0.1:$port/api/health" > "$WORK/health.json" &&
      "$BUN" -e 'try {
  const h = JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"));
  process.exit(h.status === "ok" && h.database === "ok" && h.version === process.argv[2] ? 0 : 1);
} catch { process.exit(1); }' "$WORK/health.json" "$expected"; then return 0; fi
    n=$((n + 2)); sleep 2
  done
  return 1
}

# The runner this Mac installed from the script (~/.lazyagents-runner, launchd job com.llw.lazyagents.runner) keeps the
# bundle of the day it was installed: it fell 39 protocol versions behind its server. Once the new server answers, that
# runner takes the new package's bundle (web/runner/agentes-runner.mjs, the one the server serves) and restarts.
# Only a runner of this server's own computer: its config must point at this server (loopback, PUBLIC_URL or
# server.json's publicUrl), and a home the desktop app, the host or root keeps (managedBy, mode system) is left alone.
# A runner on another computer is never reached: this only reads files of this account. Never fails the update.
RUNNER_LABEL="com.llw.lazyagents.runner"
RUNNER_PLIST="${RUNNER_PLIST:-$HOME/Library/LaunchAgents/$RUNNER_LABEL.plist}"
runner_plist_get() { /usr/bin/plutil -extract "$1" raw -o - "$RUNNER_PLIST" 2>/dev/null || true; }
update_runner() {
  new_bundle="$NEWPKG/web/runner/agentes-runner.mjs"
  [ -f "$new_bundle" ] || return 0
  runner_script="${RUNNER_SCRIPT:-}"
  if [ -z "$runner_script" ] && [ -f "$RUNNER_PLIST" ]; then runner_script=$(runner_plist_get ProgramArguments.1); fi
  case "$runner_script" in *.mjs) ;; *) return 0 ;; esac
  [ -f "$runner_script" ] || return 0
  runner_home="${RUNNER_HOME:-}"
  if [ -z "$runner_home" ] && [ -f "$RUNNER_PLIST" ]; then runner_home=$(runner_plist_get EnvironmentVariables.AGENTES_RUNNER_HOME); fi
  [ -n "$runner_home" ] || runner_home=$(dirname "$runner_script")
  [ -f "$runner_home/config.json" ] || return 0
  if ! "$BUN" -e 'const fs = require("node:fs");
const [configFile, data] = process.argv.slice(1);
const read = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return {}; } };
const origin = (u) => { try { return new URL(u).origin; } catch { return ""; } };
const c = read(configFile);
if (!c.token || !c.server || c.managedBy || c.mode === "system") process.exit(2);
let env = "";
try { env = fs.readFileSync(`${data}/.env`, "utf8"); } catch {}
const get = (k) => env.match(new RegExp(`^${k}=["\x27]?([^"\x27\\r\\n]*)`, "m"))?.[1] ?? "";
const port = get("PORT") || "4310";
const ours = [`http://127.0.0.1:${port}`, `http://localhost:${port}`, origin(get("PUBLIC_URL")), origin(read(`${data}/server.json`).publicUrl)];
process.exit(ours.includes(origin(c.server)) ? 0 : 1);' "$runner_home/config.json" "$DATA"; then
    say "Runner:   $runner_script isn't this server's own (or the app or the host keeps it): left as it is."
    return 0
  fi
  if cmp -s "$new_bundle" "$runner_script"; then say "Runner:   $runner_script is up to date."; return 0; fi
  cp -p "$runner_script" "$runner_script.previous" || return 0
  cp "$new_bundle" "$runner_script.new" && chmod 755 "$runner_script.new" && mv -f "$runner_script.new" "$runner_script" || return 1
  say "Runner:   $runner_script replaced from $NEW (the old one: $runner_script.previous)."
  if launchctl print "$DOMAIN/$RUNNER_LABEL" >/dev/null 2>&1; then
    launchctl kickstart -k "$DOMAIN/$RUNNER_LABEL" &&
      say "Runner:   $RUNNER_LABEL restarted." ||
      say "Runner:   couldn't restart $RUNNER_LABEL: run  launchctl kickstart -k $DOMAIN/$RUNNER_LABEL"
  else
    say "Runner:   not running under launchd: restart it (agentes-runner start) to use the new bundle."
  fi
}

# Prepare the next service configuration before stopping the current one.
cp -p "$PLIST" "$WORK/plist.next"
replace_launcher "$WORK/plist.next" "$NEWLAUNCHER"

STAMP=$(date +%Y%m%d-%H%M%S)
BACKUP="$DATA/backups/db-before-$NEW-$STAMP"
say "Stopping the service…"
stop_service
mkdir -p "$DATA/backups"
if [ -d "$DATA/db" ]; then cp -Rp "$DATA/db" "$BACKUP"; fi
cp -p "$DATA/.env" "$BACKUP.env" 2>/dev/null || true
cp -p "$PLIST" "$WORK/plist.before"
say "Database copied to $BACKUP"

cp -p "$WORK/plist.next" "$PLIST"
say "Starting ${NEW}…"
start_service || true
if healthy "$NEW"; then
  say "LazyAgents $NEW answers on port $(port_of). Done."
  update_runner || say "Runner:   couldn't be updated: the update of the server itself is done."
  # Packages beyond --keep (counting this one and the previous one) go; never those two.
  ls -1t "$ROOT" | while read -r v; do
    case "$v" in "$NEW"|"$CURRENT"|*.old.*) continue ;; esac
    [ -x "$ROOT/$v/bin/lazyagents-server" ] || continue
    printf '%s\n' "$v"
  done | tail -n +"$((KEEP > 2 ? KEEP - 1 : 1))" | while read -r v; do rm -rf "${ROOT:?}/$v"; done
  exit 0
fi

say "$NEW didn't answer /api/health within ${HEALTH_WAIT} s: rolling back to $CURRENT."
stop_service
if [ -d "$BACKUP" ]; then
  rm -rf "$DATA/db.failed-$STAMP"
  [ -d "$DATA/db" ] && mv "$DATA/db" "$DATA/db.failed-$STAMP"
  cp -Rp "$BACKUP" "$DATA/db"
fi
cp -p "$WORK/plist.before" "$PLIST"
[ ! -f "$BACKUP.env" ] || cp -p "$BACKUP.env" "$DATA/.env"
start_service || true
if healthy "$CURRENT"; then
  die "rolled back: $CURRENT runs again with the database as it was. The failed one's log: $DATA/logs/server.log"
fi
die "rolled back, but $CURRENT doesn't answer either: see $DATA/logs/server.log (database copy: $BACKUP)"
