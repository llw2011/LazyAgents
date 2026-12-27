# About LazyAgents

**LazyAgents is a modified fork of [agentes.chat](https://github.com/agentes-chat/agentes-chat)**, maintained by
[llw2011](https://github.com/llw2011) at <https://github.com/llw2011/LazyAgents>, modified from November 2026 on.
It is not the official project, and it is **not affiliated with or endorsed by AGENTESCHAT, LLC**.

agentes.chat is copyright AGENTESCHAT, LLC (named Codari Global, LLC until November 2026) and licensed AGPL-3.0-only with an additional permission under
section 7 ([LICENSE](LICENSE), [NOTICE](NOTICE)). This fork keeps the same license and every copyright notice. Its
modifications are under the same terms. `packages/setup` stays MIT. The About screens keep the attribution NOTICE
requires ("Based on agentes.chat by AGENTESCHAT, LLC") and add that LazyAgents is a modified version.

## What changed

- **Own name and logo.** The product is called LazyAgents everywhere a person reads it: the desktop app, the web
  app's title and manifest, the phone app's name, the server's and the installer's messages, the CLI's help, the
  docs and every language. The logo is this fork's own (a sleepy amber agent face on an indigo tile,
  `packages/ui/src/brand/lazyagents.js`); upstream's logo files are gone.
- **Own identifiers.**
  - Desktop and phone bundle ID `com.llw.lazyagents` (the phone's variants add `.preview` / `.development`).
  - launchd label `com.llw.lazyagents.server` (systemd unit `lazyagents-server`).
  - Data folder `~/.lazyagents` (`%USERPROFILE%\.lazyagents` on Windows), agents' runner folder
    `~/.lazyagents-runner`, the server's `.env` and the `managed-by` marker inside it.
  - Deep links `lazyagents://`.
  - Native packages `lazyagents-native-<version>-<os>-<arch>.tar.gz` with `bin/lazyagents-server`.
  - **Nothing migrates from upstream.** LazyAgents never reads, moves or deletes `~/.agentes`, `~/.agentes-runner`,
    the `chat.agentes.*` app folders or upstream's LaunchAgents. Both apps can live on one computer; to move data
    over, export from agentes.chat and import into LazyAgents (Settings › Import and export), or copy the folder
    yourself while both are stopped. Agents' command policy keeps both `~/.lazyagents` and `~/.agentes` out of reach.
- **Versions start again at 0.0.1, in betas first** (`0.0.1-beta.1`, `0.0.1-beta.2`, … then `0.0.1`): one version for
  the desktop app and the server, committed in `tauri.conf.json`, `apps/desktop/package.json`, `Cargo.toml` and
  `apps/server/package.json` (the fork guard keeps them equal) and matching the release tag `v<version>`, which
  the publisher creates only after verifying both signatures. Versions compare by semver: `0.0.1-beta.2` is newer than `0.0.1-beta.1`,
  and `0.0.1` newer than any of its betas. The updater compares LazyAgents versions only.

- **No telemetry.** The usage report and everything that sent it is removed.
- **No feedback relay.** Nothing a person writes in the feedback form goes to the agentes.chat team.
  `FEEDBACK_EMAIL` sends it to your own address; without it, there is no form. The `/api/feedback/inbox` route,
  `FEEDBACK_RELAY`, `FEEDBACK_INBOX` and `FEEDBACK_URL` are gone.
- **No push relay.** Phones get pushes only straight from your server to Firebase and Apple, with your own
  credentials (`FIREBASE_SERVICE_ACCOUNT`, `APNS_KEY`). `PUSH_SENDER` is now `auto`, `direct` or `off`, and
  `PUSH_RELAY_URL` and `PUSH_RELAY_SERVE` are gone. The upstream store apps don't get pushes from a fork server.
- **Updates from this fork.**
  - The desktop app reads `latest.json` from the public `desktop-latest` prerelease
    (`apps/desktop/src-tauri/src/ota.rs`). Updates must be signed with this fork's
    own Tauri key, and the public key is in `apps/desktop/src-tauri/tauri.conf.json`.
  - "Download version …" opens only `https://github.com/llw2011/LazyAgents/releases/`.
  - The installer, the compose file and the native server packages also come from this fork's releases.
  - `SOURCE_URL` and `DESKTOP_RELEASES_REPO` point here.
- **Safer "Run on this Mac".**
  - The desktop app writes a `managed-by` marker in the data folder.
  - It finds a server that is already set up by launchd or systemd (`com.llw.lazyagents.server`), by `server.json` or
    on ports 4310–4329. It attaches to such a server rather than installing over it.
  - It adds only the `.env` keys that are missing, and it never overwrites a `PUBLIC_URL` it didn't write.
- **Upstream material removed.** This covers the CLA and the commercial-license offer, funding and support links,
  Cloud calls to action and the upstream contact addresses. Security reports, conduct and support now go to this
  fork.
- **Fork tooling.** It lives in `scripts/fork/`: `update-native.sh`, `sync-upstream.sh`, a minisign verifier and the
  guard test `fork-guard.test.ts`. The build, signing and publication workflows are in `.github/workflows/fork-*.yml`. The upstream
  release workflows only run in `agentes-chat/agentes-chat`.

Public commits group reviewed snapshots. Private history and local reports stay outside this repository.

## What still reaches outside

Each of these is either a choice the user makes or a third party the feature needs:

- **Help links** for shared features still open `agentes.chat/docs` when clicked on the web and desktop; the phone
  reads the help pages it ships (Você › Help center). Installation links open this
  fork's guide, available locally even without GitHub. `SELF_HOSTING.md`
  is the one source: every server draws it at `/docs/self-hosting` (public, no sign-in; `apps/server/src/guide.ts`,
  drawn by `packages/ui/src/guide-html.ts`; the file is bundled into the native server and the image like
  `install.sh`), and the desktop app carries it for its first run's "Install on a server". Links to it are the
  current server's address and `/docs/self-hosting#section` (`guideUrl` in `@agenteschat/i18n/guide`). The setup,
  `install.sh` and the MIT setup package name the file, as no server exists yet there. The fork guard keeps
  `github.com/llw2011/LazyAgents/blob/` out of user-facing code. Cloud hosting is no longer offered, and the phone has no default server.
- **Docker install.** Build this fork's images from the same checkout as its setup and compose file (`SELF_HOSTING.md`). Defaults are local images, and the prerequisite installer requires an explicit local setup build.
- **Model providers and connectors** you configure, and OpenCode's public model list.
- **Web search** through DuckDuckGo, when an agent searches.
- **Downloads for agent computers**: Bun and agent-browser from GitHub, plus Chrome.
- **Opt-in services**: Firebase/APNs and browser push services, Composio, GIPHY, Tailscale, Turnstile and Sentry.
  Each needs its own key or setting.

## Releases and updates

The [release guide](PUBLIC_RELEASE.md) describes the maintainer commands. Each step is manual.
The private main branch receives reviewed changes first. Its scanned source snapshot becomes a commit on
public main. The public build boots the packaged Linux server, checks its database and verifies the universal
Mac app. The private signer checks the source tree and the public run before signing the app bundle and
`native.json`. It also signs the Windows installer. The public publisher verifies the signatures and checks all 20 uploaded files before opening
the version release. The last step updates `latest.json` on the `desktop-latest` prerelease.

The beta channel includes prereleases. The native packages cover macOS and Linux on x64 and ARM64.
The desktop release includes a universal Mac DMG and updater bundle. The app is ad hoc signed and
not notarized. macOS may ask for permission again after an update. The OTA signature is separate.
Keep an offline backup of the updater key. Losing it requires a fresh installation on each Mac.

### Windows (x64)

The release includes `lazyagents_<version>_x64-setup.exe` (NSIS, per user), its `.sha256` and its updater `.sig`.
The private signer signs it with our own self-signed certificate (`CN=LazyAgents (self-signed)`, secrets
`WINDOWS_PFX_BASE64` and `WINDOWS_PFX_PASSWORD`) using `osslsigncode`, then signs the signed file with the updater key.
The public publisher gets only the signature block and attaches it to the unsigned installer it built,
so no signed binary crosses from the private repository. `latest.json` lists it as `windows-x86_64` and `windows-x86_64-nsis`.

No commercial certificate means Windows SmartScreen warns on the first run ("Windows protected your PC"):
choose "More info", then "Run anyway". To trust the publisher first, import the public certificate
(`lazyagents-codesign.cer`, kept with the signing material, never the `.pfx`) into "Trusted Publishers" and
"Trusted Root Certification Authorities" of the current user. SmartScreen reputation still builds only with downloads.

Windows 的版本使用自签名证书：首次运行 SmartScreen 会提示“Windows 已保护你的电脑”，点“更多信息”再点“仍要运行”。
若要先信任发布者，把公开证书 `.cer`（不是 `.pfx`）导入当前用户的“受信任的发布者”和“受信任的根证书颁发机构”。

### Public updates

The desktop app reads the public manifest and accepts only this fork's matching versioned universal bundle.
The native updater reads public releases without using local credentials. Both verify signatures with the
existing fork key. Private builds distributed before this change must be replaced from a fresh build.
See [the publication checklist](PUBLIC_RELEASE.md) before the first public release.

### Native server (launchd) update

Download `update-native.sh` from the public release, then:

```sh
sh update-native.sh --dry-run      # see what it would do
sh update-native.sh                # newest release (betas included); or --version 0.0.1-beta.1
```

The script works like this:

1. It reads the `com.llw.lazyagents.server` LaunchAgent.
2. It reads the release through the public GitHub API, then verifies `native.json`'s signature and the package's sha256.
3. It installs next to the current version and backs up the database and `.env`.
4. It swaps the service to the new version and waits for `/api/health`.
5. If the server doesn't come back healthy, it rolls back.
6. Once the new server is healthy, the runner this Mac installed from the script (`~/.lazyagents-runner`, job
   `com.llw.lazyagents.runner`) takes the new package's `web/runner/agentes-runner.mjs` (the old one stays as
   `agentes-runner.mjs.previous`) and is restarted with `launchctl kickstart -k`. Only when its `config.json` points at this
   server (loopback, `PUBLIC_URL`) and no app, host or root keeps it; a runner on another computer is never touched.
   Settings › Server updates runs this same script, so it does the same.

It refuses a data folder that the desktop app manages, unless you pass `--force`.

### Following upstream

`scripts/fork/sync-upstream.sh` merges `agentes-chat/agentes-chat` `main` into a `sync/upstream-<date>` branch
and runs the fork's guard tests. The guards fail if a merge brings back telemetry, a relay, upstream update
endpoints, the upstream name or IDs where LazyAgents has its own, or a committed token. Review the branch, then
merge it yourself. The script prints the conflict strategy: keep this fork's side for the brand (names, IDs, the
logo, the `lazyagents` scheme and folders), the updater and OTA files, and the removed relays; take upstream's side
for features, then run the rename again on any new user-facing "agentes.chat" text (not on the identifiers listed
below).

#### The record of the fork (rules since 2026-12-25)

What's new on the phone opens with "Fork from upstream": how LazyAgents differs, the upstream features it leaves out
and why, and every upstream commit not merged yet, grouped by what the next sync does with it, with why and the first
upstream release that has it. It comes from `scripts/fork/upstream.json`, kept by hand, and `scripts/fork/whats-new.ts`,
which writes `packages/client/src/lib/fork-changes.json`.

1. Before every sync and every release: `git fetch upstream main` and `bun scripts/fork/whats-new.ts`. It names each
   upstream commit with no reason yet. Review it and add it to `reviewed` with a reason from `reasons` (a `plan`:
   merge, change, apk or never, and why in Chinese and English), adding a reason or a `note` where needed. `rules`
   give a reason by subject (upstream's version bumps, its own CI).
2. At a sync: set `synced` to the upstream commit merged (sha, tag or label, date), add what the merge removes to
   `dropped`, and drop the merged commits from `reviewed`.
3. Add each new fork-only behaviour to `differences`.
4. Run `bun scripts/fork/whats-new.ts` again and commit the result. At a release, once more after the release commit, before an APK or OTA is built. `bun test scripts/fork` fails when the app's copy,
   `synced` or a reason is missing.

#### The words (rules since 2026-11-24)

The 0.0.1-beta.7 merge took upstream's locale files whole: twelve languages said agentes.chat again, the words of
the removed usage report and problem reports came back, and Settings › Server updates lost its words. So:

1. **Never take a word file whole from either side** (`git checkout --theirs`/`--ours` on
   `packages/i18n/src/locales/*.json`, `apps/desktop/src/i18n/locales/*.json`,
   `apps/mobile/src/features/i18n/locales/*.json`, `en.ts`, `pt-BR.ts`, `keys.*.ts`). Merge them **key by key**:
   upstream's new or changed words come in, the fork's own keys (`settings.serverUpdates.*`) stay, keys the fork
   removed (`settings.telemetry.*`, `problemReport.*`, `hosting.cloud.*`) stay removed.
2. **Every new word a person reads says LazyAgents**, in every language, compounds too (`agentes.chat-App` →
   `LazyAgents-App`). Only `settings.about.basedOn` keeps `<site>agentes.chat</site> … AGENTESCHAT, LLC` (NOTICE).
   URLs, comments and the identifiers below stay as they are.
3. **Every language has every English key** (`bun test packages/i18n`, "every language against English").
4. **The guard decides**: `bun test scripts/fork` checks 1–3 ("the words say LazyAgents in every language"). It runs in
   `sync-upstream.sh` after a merge and in `fork-release.yml` before a build: a release with broken words is not
   built. Never tag a release without it passing locally first.

## What still says "agentes"

On purpose, so LazyAgents stays compatible with upstream's protocol and code, and to keep merges small:

- **Attribution and upstream's own things:** "Based on agentes.chat by AGENTESCHAT, LLC", LICENSE, NOTICE,
  TRADEMARKS.md, the legal pages (they are agentes.chat Cloud's Terms and Privacy Policy), links to upstream, and historical documentation about **agentes.chat Cloud**. It is not offered as a hosting option.
- **Protocol and data formats:** the instance name `agentes.chat` in `GET /api/instance` (apps check it to know a
  server), the HKDF salts and secret-box labels (changing them would make stored secrets unreadable), the
  `<!-- agentes.chat -->` mark on agents' GitHub comments, the import/export bundle `agenteschat`, the MCP server
  name `agentes` that AI apps list, without any special hosting mode for upstream addresses.
- **Internal names:** the private `@agenteschat/*` packages and imports (setup is `@lazyagents/setup`), the `AGENTES_*` environment variables, the
  `agentes-runner` sidecar and its systemd/`/var/lib` folders, the `.agentes/` folder in an agent's own folder
  (missions, browser profile), `~/agentes/<workspace>` agent folders, `agentes/<id>/` branches, the Postgres
  user/database and the compose service `agentes`, the phone app's storage prefix, the Kotlin module
  `chat.agentes.appicon`, the Rust crate `agentes-desktop`.
- **Docker names** retain the compose service name `agentes`; images and setup now come from this checkout.

## Name and trademarks

"agentes", "agentes.chat" and its logo are trademarks of AGENTESCHAT, LLC ([TRADEMARKS.md](TRADEMARKS.md)), and the
license grants no rights to them. LazyAgents has its own name, logo and bundle IDs, and names agentes.chat only to
say where it comes from, as the attribution above requires.
