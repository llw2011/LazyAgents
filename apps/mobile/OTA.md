# Android updates without Firebase

Android 0.1.2 adds the native update client. Older APKs need one covering install with the existing `com.llw.lazyagents` release signing key. Do not uninstall or clear application storage. Firebase notifications are configured separately.

The About screen shows the app version, update revision and a manual **Check for updates** action. A downloaded update waits until the next cold start, or the person explicitly chooses **Restart to apply update**. Account and saved server storage are unchanged. On a failed download the installed code remains available. Expo's normal startup error recovery remains enabled.

## Build and release

1. Preserve the APK signing key and increase `ANDROID_VERSION_CODE`. The app version in `app.config.ts` is also the native runtime version. For this installation the APK uses `0.1.2` / code `3`.
2. Build with `APP_VARIANT=production` and the HTTPS `EXPO_PUBLIC_API_URL`. The build uses that origin's `/api/mobile-updates/manifest`, the variant channel, and `certs/ota.pem`. A build with no HTTPS server has updates disabled. `expo-updates` is pinned to the version recommended by the installed Expo SDK.
3. Verify the final APK signature, package and version. Record a `RuntimeSeal` as defined in `scripts/package-update.ts`: the APK SHA-256, embedded `app.manifest` commit time, public certificate fingerprint, runtime/channel/package/update URL and `nativeInputs(repo)` result.
4. Change only compatible JavaScript/resources and `ota-release.json`. Keep the native version unchanged for an OTA. Export with the same build environment using `node node_modules/expo/bin/cli export --platform android --output-dir <export-dir> --source-maps`. Save the evaluated public Expo config as JSON from `expo config --type public --json`.
5. Package offline, passing the private signing key through standard input (not a command argument or client configuration):

   ```sh
   bun apps/mobile/scripts/package-update.ts \
     --export-dir <export-dir> --config <public-config.json> \
     --seal <runtime.json> --certificate apps/mobile/certs/ota.pem \
     --output <new-release-dir> --repo <repository-root>
   ```

   The publisher rejects a mismatched native-input seal, signing identity, server, package, channel or runtime. Only an Android Metro export can be packaged. Source maps are not included in the public payload.
6. Set `MOBILE_UPDATES_DIR` on the existing LazyAgents server. Upload immutable `assets/` first and verify each SHA-256. Keep every published asset. Verify the manifest's RSA signature with the APK's public certificate and confirm every referenced asset exists. Then atomically replace `channels/production/0.1.2.json`. Archive the previous manifest and reject a creation time that is not newer. There is no public upload endpoint.
7. Request the actual public manifest with headers `expo-protocol-version: 1`, `expo-platform: android`, `expo-runtime-version: 0.1.2`, `expo-channel-name: production`, and `accept: multipart/mixed,application/expo+json,application/json`. Verify the `expo-signature` header against the response bytes, and download/hash every listed asset. A preview channel or an older runtime must not receive this update.

The current installation keeps its APK key and DPAPI-protected OTA private key in separate ignored directories on the publishing Host. Only the OTA certificate is included in source/APK. No GitHub read token is embedded in the phone app. A new self-hoster must create and retain their own certificate and signing key.

## Native changes and recovery

Native dependencies, permissions, launcher icons, certificate rotation and Firebase client configuration require a new APK and runtime version. For a JavaScript regression, republish a known-good bundle with a **newer** creation time and a new signed manifest ID. Do not point the channel back to an older timestamp, clear the user's storage, or delete immutable assets.

Server deployment should preserve the installation's existing program changes and keep a backup of its program and configuration. A subsequent full server upgrade must include the mobile routes/configuration in source. An older complete server package would otherwise remove the route, although already installed phone versions continue to launch.

## Acceptance boundary

Automated checks cover packaging, protocol, signatures, hashes, native compatibility and public downloads. A real phone still needs to confirm covering installation without losing login/settings, visible update revision changes, offline start, retry after a failed download, and a Gemma conversation. A successful public HTTP probe is not proof that a phone installed the update.
