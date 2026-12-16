# 0195. Signed Android updates on the installation's server

Status: accepted. Date: 2026-11-17.

## Context

Android 0.1.1 has no enabled update client. Its signed APK must be replaced once to add that native capability. Firebase delivers notifications and is independent of app updates. A private repository's download token must not be distributed inside the phone app.

## Decision

Use the SDK-compatible `expo-updates` client and the Expo Updates v1 protocol. A build with an HTTPS default server checks `/api/mobile-updates/manifest` on that server. The build variant is its `expo-channel-name`; the app version is its native runtime version. The current serving implementation supports Android only.

The optional server configuration `MOBILE_UPDATES_DIR` contains pre-signed manifests under `channels/<channel>/<runtime>.json` and assets named by their SHA-256 under `assets/`. Routes expose only those files, reject invalid request headers and paths, and preserve manifest bytes. Unknown runtime/channel pairs receive no update. Manifests are never cached; assets are immutable. Publishing requires filesystem access, not a public HTTP write route.

An RSA code-signing certificate is pinned in the APK. The corresponding private key stays with the publisher, outside the server and repository. The Android APK signing key is a separate existing key and must stay unchanged for covering installs. Signed manifests contain SHA-256 hashes for every asset. `package-update.ts` checks the export's runtime, package, channel, endpoint and certificate against a seal made alongside the base APK. Changes to the lockfile, mobile dependencies, native config/plugins, certificate or native assets require another APK/runtime. The publisher uploads and verifies all immutable assets before atomically promoting the channel manifest, refusing timestamp regression.

Startup checks do not delay the embedded app. A downloaded update is used on a later cold start; the About page also offers a manual check and an explicit restart. Account storage, saved servers, app identifier and preferences are not reset. Expo's embedded update and normal error recovery remain enabled. This is recovery for startup failures, not a promise that arbitrary application regressions are detected. To revert a later functional regression, republish the known-good JavaScript as a **newer** signed update for the same runtime.

## Consequences and acceptance

- Native dependencies, permissions, Firebase setup and launcher icons still require a new APK. Compatible JavaScript, translations and images can update over the air.
- No EAS or Firebase account is needed for this delivery path. A self-hoster building their own app must replace the public certificate with their own signing identity.
- A release keeps its APK checksum, certificate fingerprint, native-input seal, manifest signature, immutable resources and publication record. Source map or local build artifacts must not be served from the public asset directory.
- Unit tests and public HTTP/signature/hash verification establish server and artifact correctness. Same-signature install, preserved login/settings, actual download/restart, offline startup and Gemma use still require phone acceptance. Server checks must never be described as completed phone acceptance.

References: Expo Updates v1 protocol, Expo SDK 58 Updates API, and Expo's custom update server example. The implementation uses the protocol, not Expo's hosted publishing service.
