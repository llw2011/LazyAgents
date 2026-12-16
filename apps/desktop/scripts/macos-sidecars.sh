#!/usr/bin/env bash
# Run from the repository root. Both desktop release workflows use these commands.
set -euo pipefail

# The macOS Tauri config declares every executable that the universal app ships.
sidecars=$(jq -er '.bundle.externalBin[] | split("/") | last' apps/desktop/src-tauri/tauri.macos.conf.json)
case "${1:-}" in
  prepare)
    : "${BIN_DIR:?set BIN_DIR to the Tauri binaries directory}"
    mkdir -p "$BIN_DIR"
    bun build --compile --target=bun-darwin-arm64 apps/server/runner/main.ts --outfile "$BIN_DIR/agentes-runner-aarch64-apple-darwin"
    bun build --compile --target=bun-darwin-x64 apps/server/runner/main.ts --outfile "$BIN_DIR/agentes-runner-x86_64-apple-darwin"
    bun -e '
      import { AGENT_BROWSER_SHA256, AGENT_BROWSER_VERSION, agentBrowserAsset } from "./packages/adapters/src/machine-protocol.ts";
      for (const target of ["darwin-arm64", "darwin-x64"]) {
        console.log([AGENT_BROWSER_VERSION, agentBrowserAsset(target), AGENT_BROWSER_SHA256[target]].join(" "));
      }
    ' > "$RUNNER_TEMP/agent-browser.txt"
    while read -r AB_VERSION ASSET SHA; do
      case "$ASSET" in
        *darwin-arm64) TRIPLE=aarch64-apple-darwin ;;
        *darwin-x64) TRIPLE=x86_64-apple-darwin ;;
        *) exit 1 ;;
      esac
      OUT="$BIN_DIR/agent-browser-$TRIPLE"
      curl -fsSL --retry 3 -o "$OUT" \
        "https://github.com/vercel-labs/agent-browser/releases/download/v$AB_VERSION/$ASSET"
      echo "$SHA  $OUT" | shasum -a 256 -c -
      chmod +x "$OUT"
    done < "$RUNNER_TEMP/agent-browser.txt"

    bun apps/desktop/scripts/fetch-agent-desktop.ts "$BIN_DIR" aarch64-apple-darwin x86_64-apple-darwin
    while IFS= read -r name; do
      binary="$BIN_DIR/$name-universal-apple-darwin"
      lipo -create -output "$binary" "$BIN_DIR/$name-aarch64-apple-darwin" "$BIN_DIR/$name-x86_64-apple-darwin"
      chmod +x "$binary"
    done <<< "$sidecars"
    echo '{"text":"git push origin main","how":"ask","code":false}' |
      "$BIN_DIR/agentes-runner-universal-apple-darwin" script-check | grep '"pushes":\[' > /dev/null
    ;;
  verify)
    app=${2:?supply the bundled .app}
    codesign --verify --deep --strict "$app"
    while IFS= read -r name; do
      binary="$app/Contents/MacOS/$name"
      test -x "$binary"
      codesign --verify --strict "$binary"
      lipo "$binary" -verify_arch arm64 x86_64
    done <<< "$sidecars"
    "$app/Contents/MacOS/agent-browser" --version
    "$app/Contents/MacOS/agent-desktop" --version
    for resource in LICENSE NOTICE server/native.js web/index.html licenses/agent-desktop/LICENSE licenses/agent-browser/LICENSE licenses/bun/LICENSE.md; do
      test -s "$app/Contents/Resources/$resource"
    done
    ;;
  *) echo "usage: $0 prepare | verify <bundle.app>" >&2; exit 2 ;;
esac
