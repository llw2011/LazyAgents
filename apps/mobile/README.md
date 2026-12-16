# LazyAgents (phone app)

Expo + React Native app for LazyAgents (ADR 0035).

Code is checked in CI (`.github/workflows/ci.yml`: lint, typecheck,
unit tests of the pure logic in `apps/mobile/test`). Android builds on the **Android build** workflow
(`.github/workflows/android.yml`) and iOS on **iOS build** (`.github/workflows/ios.yml`); EAS
(`.github/workflows/mobile.yml`) still works for either platform.
The native projects (`ios/`, `android/`) are made from `app.config.ts` and `plugins/` by `expo prebuild` and never
committed. **Credentials never go in the repo** (it is public): the upload key, Firebase's files and store accounts
live in GitHub's secrets or the stores.

## Versions

Each store has its own version in `versions.json` (`app.config.ts` takes the one of the platform it builds,
`APP_PLATFORM`). The **iOS build** and the **Android build** raise their own on main, as the desktop app's release does:
`release` = fix (0.0.x), feature (0.x.0) or major (x.0.0) commits the new version to main and tags `ios-v<version>` or
`android-v<version>` before building (`.github/actions/mobile-version`, with the `RELEASE_DEPLOY_KEY` deploy key the
desktop release pushes with). `none`, a branch, an iOS build not sent to TestFlight and an Android preview build the
current version. Build numbers keep growing on their own (each workflow's base plus its run number). On TestFlight the
first build of each new version goes through Apple's beta review before the public group gets it.

## Android on GitHub Actions

Run **Android build** (Actions → Run workflow) with `preview` (an arm64 APK to install directly, kept as the run's
artifact) or `production` (an app bundle for arm64 and 32-bit ARM phones; with `PLAY_SERVICE_ACCOUNT_JSON` set it also
goes to the Play Store's internal track as a draft). It runs `expo prebuild --platform android --clean` and Gradle on
GitHub's standard runner (or `CI_RUNNER_XLARGE`), with extra swap and two Gradle workers so it fits in 16 GB;
`plugins/with-android-release-signing.js` signs the release with the upload key from the environment. Nothing goes
through EAS.

One time, in GitHub → Settings → Secrets and variables → Actions:
1. The upload key: make one once (`keytool -genkeypair -v -storetype PKCS12 -keystore upload.keystore -alias upload
   -keyalg RSA -keysize 2048 -validity 10000`) and keep it and its password somewhere safe; every update on the Play
   Store is signed with it (Play App Signing lets Google reset a lost one). Add `ANDROID_KEYSTORE_BASE64`
   (`base64 -i upload.keystore`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`upload`) and
   `ANDROID_KEY_PASSWORD` (a PKCS12 keystore uses the same password for both). Without them the workflow stops at
   its first step.
2. Optional: `GOOGLE_SERVICES_JSON_BASE64`, Firebase's `google-services.json` in base64, for push on Android. The
   file must list the variant's package (`com.llw.lazyagents`, `com.llw.lazyagents.preview`); an invalid file or
   mismatched package stops the build before prebuild. Omitting the secret still builds without push, with a warning.
   The server sends those pushes to Firebase itself, with a service account of
   the same Firebase project (`FIREBASE_SERVICE_ACCOUNT`); this fork has no push relay, so a server pushes only with its own credentials.
3. The variable `ANDROID_VERSION_CODE_BASE` (Variables tab, not Secrets), added to the run number: the last version
   code on Play, or `0` before the first upload. A production build stops at once without it.
4. Optional: `PLAY_SERVICE_ACCOUNT_JSON` (a Play Console service account allowed to release; Play takes API uploads
   only after the app's first bundle was uploaded by hand).

A preview APK installs over an earlier one only when both were signed with the same key.

The workflow's optional **Default server URL** selects the server offered on first launch. Use its public HTTPS
address; leaving it empty keeps the server picker. The address is public app configuration, never a credential.

## Signed APK on your own computer

With the repository's dependencies, JDK 17 and the Android SDK (Platform 37.0, Build Tools 37.0.0,
NDK 27.1.12297006) available, set `JAVA_HOME`, `ANDROID_HOME`,
`APP_VARIANT=production`, `ANDROID_VERSION_CODE` (increase it for each release), and optionally
`EXPO_PUBLIC_API_URL`. Set `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and
`ANDROID_KEY_PASSWORD` to your own release key before running Gradle. Keep the key and its password outside
version control and reuse them for updates; without the key the local template falls back to debug signing.

From `apps/mobile`, run `bunx --no-install expo prebuild --platform android --no-install`, then from its generated
`android` directory run `./gradlew --no-daemon --max-workers=2 -PreactNativeArchitectures=arm64-v8a assembleRelease`
(`.\gradlew.bat` in PowerShell). The signed APK is `app/build/outputs/apk/release/app-release.apk`.
Verify its certificate with the Android SDK's `apksigner verify --verbose --print-certs` before sharing it.
This builds a directly installable APK with the production app ID; it does not submit anything to a store.
Without the app's Firebase configuration and the server's matching credentials, background push is unavailable.

On Windows, the isolated dependency layout can exceed native tools' path limits. Install CMake 3.31.6 in the SDK
and add `--init-script ../scripts/windows-native-paths.gradle -Pandroid.cmakeVersion=3.31.6
-Pexpo.android.cmakeObjectPathMax=240` to the Gradle command (on one line). The init script puts generated CMake
files in the repository's ignored `.data/android-cxx` folder; the source, dependency layout and system settings stay
unchanged. Expo applies the selected CMake version to every native module.

## Android background notifications with your own Firebase project

The phone and server must use the same Firebase project (ADR 0152). This fork sends directly to FCM; an Expo account,
an EAS project and a Play Store release are not needed for this path. The Android phone needs compatible Google Play
services and network access to Google's services. A phone without those services needs a different push provider.

One connected phone is only a reference sample. Record compatibility and delivery per phone; do not select a
provider for all users from one phone's brand, ROM or installed Google apps. FCM remains the currently implemented
Android path; other providers have not been added or selected. Registration recovery and per-device removal can
be tested without choosing another provider or supplying Firebase credentials.

Prepare these together in Firebase / Google Cloud:

1. A Firebase project you administer, with an Android app registered as **`com.llw.lazyagents`** for production.
   A preview build needs its own **`com.llw.lazyagents.preview`** entry. Download that app's **`google-services.json`**
   from Project settings → Your apps. This is the client configuration; it is not a service account key.
2. Enable the project's **Firebase Cloud Messaging API (HTTP v1)**. Use a dedicated service account in that project
   with **Firebase Cloud Messaging API Admin** (`roles/firebasecloudmessaging.admin`), and securely save its JSON
   private key. Keep this key on the server or in a private staging directory; never in the APK or repository.
3. If the client API key has Android application restrictions, allow the app's package and the **certificate that
   signs the installed APK**. Its SHA-1 is printed by `apksigner verify --print-certs`; for direct APK installs use
   your release key, while Play installs use Play's app signing certificate. API restrictions must permit the
   Firebase Installations API and FCM Registration API.

Before a local build, run this from the repository root (absolute paths work on Windows and macOS):

```sh
bun apps/mobile/scripts/check-android-push.ts --google-services /private/path/google-services.json --package com.llw.lazyagents --service-account /private/path/firebase-service-account.json
```

The optional `--service-account` checks that both files name the same project and the key is a valid RSA key. The
command makes no network requests, sends no message, prints no credentials, and cannot prove cloud permissions or
delivery. The Android workflow runs the client-only check; a server private key is never required to build the APK.
For local files inside this checkout, use an ignored directory such as `.data/android-push/`.

Set `GOOGLE_SERVICES_JSON` to the client file's absolute path **before `expo prebuild`**, then build with the same
release signing key and a higher `ANDROID_VERSION_CODE`. The delivered APK must contain the Firebase app configuration;
enabling the server alone does not add it to an already installed APK.

Adding Firebase configuration changes the native build. Increase the app version as well as `ANDROID_VERSION_CODE`
so the app-version OTA runtime changes; do not publish it as a script update for an older build without Firebase.
Keep the existing release signing key and package name so people can install over their current app.

If registration fails while offline, returning to the foreground retries it. Concurrent foreground checks share
one attempt, and successful registration is not repeated on every foreground event. Permission and the in-app
off switch are read again each time; there is no background polling. The Android notification channel is created
before asking for notification permission.

A native token request times out after 15 seconds so an unavailable push service cannot hold later registration
or removal indefinitely. Token uploads and removals run in order: turning notifications off cancels earlier queued
registrations and removes the token from any upload already in flight. Signing out of one server removes only that
server's registration. A later explicit opt-in can register again. Server tests cover a person with multiple phones:
removing one token leaves the other phones and other people's devices intact.

On the server, set **`FIREBASE_SERVICE_ACCOUNT`** to the service account file's JSON contents or base64 of the file
(not its path), and change **`PUSH_SENDER=off`** to **`auto`**. `auto` enables each platform only when its own
credentials are present, so check any existing APNs credentials too. A native server reads these from its data directory's `.env`; restart
that server after saving them. Do not copy the service account into the mobile source or `EXPO_PUBLIC_*` variables.

To verify on a phone: install the new signed APK, sign in and enable notifications in the app and Android settings.
Ask an agent a question, leave the conversation on every device, put the phone app in the background and wait for
the reply. Check the notification and tap it to open the correct conversation. Repeat with the phone locked. Do not
use Android's **Force stop** for this test: it prevents normal push delivery until the app is opened again. Normal
priority messages may wait while Android is in Doze; an open conversation or already-read reply may intentionally
suppress a notification. Check the app's notification and battery settings when diagnosing delayed delivery.

References: [Firebase Android setup](https://firebase.google.com/docs/cloud-messaging/android/get-started),
[HTTP v1 server authentication](https://firebase.google.com/docs/cloud-messaging/send/v1-api),
[FCM role permissions](https://docs.cloud.google.com/iam/docs/roles-permissions/firebasecloudmessaging), and
[Firebase API key restrictions](https://firebase.google.com/docs/projects/api-keys). These describe the client
configuration, server key, API permissions and device requirements.

## iOS on GitHub Actions

Run **iOS build** (Actions → Run workflow): production only, sent to TestFlight (or, with "Send to TestFlight" off,
an `.ipa` kept as the run's artifact). It runs `expo prebuild --platform ios --clean`, `pod install`, then
`xcodebuild archive` and `-exportArchive` on a macOS runner. Signing is automatic: with the App Store Connect API
key, Xcode asks Apple for the certificate and the profiles of the app and its share extension
(`com.llw.lazyagents.share-extension`, app group `group.com.llw.lazyagents`); only the development certificate the archive
is signed with is kept, as a secret (step 3). Nothing goes through EAS.

One time:
1. In App Store Connect: the app exists for `com.llw.lazyagents` (an upload is refused before that), and an API key
   with the **Admin** role (Users and Access → Integrations → App Store Connect API); automatic signing takes no
   lesser role.
2. In GitHub → Settings → Secrets and variables → Actions: `APPLE_TEAM_ID` (the team's id), `ASC_API_KEY_ID` (the
   key's id), `ASC_API_ISSUER_ID` (the issuer id) and `ASC_API_KEY_P8` (the text of the `.p8` file). Without them
   the workflow stops at its first step.
3. The development certificate the archive is signed with, kept so a run doesn't make a new one (every runner is a
   fresh machine, so each run made a certificate until the account hit Apple's limit): a key and a CSR
   (`openssl req -new -newkey rsa:2048 -nodes -keyout ci.key -out ci.csr -subj "/CN=CI"`), a DEVELOPMENT
   certificate from it (App Store Connect API, or the developer site), then a `.p12` of both with a password
   (`openssl pkcs12 -export -inkey ci.key -in ci.pem -out ci.p12 -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES
   -macalg sha1`, which the runner's keychain imports). Secrets: `IOS_DEV_CERT_P12` (the `.p12` in base64) and
   `IOS_DEV_CERT_PASSWORD`. Without them a run still signs, making a certificate of its own.
4. Optional: the variable `IOS_BUILD_NUMBER_BASE` (added to the run number) above the last build number in App
   Store Connect, if any.

A build made by your own team needs your own bundle id: Apple gives `com.llw.lazyagents` to one team only.

The iPhone app carries the Apple Watch app (ADR 0279: `watch/`, added by `plugins/with-watch-app.js`), whose two
identifiers (`….watchkitapp` and `….watchkitapp.widgets`) automatic signing registers on the first build. The archive
needs the watchOS platform on the runner; a run downloads it when it's missing. **watch** (instead of a build): the
watch app built for the watchOS Simulator and opened on its sample screens (`-demo <scene>`), the pictures kept as the
run's artifact (`watch-screens-<run>`).

## Get a build on a phone with EAS

1. One time, on expo.dev: create your own project and an access token (Account settings → Access tokens).
   This fork has no default EAS project; set `EAS_PROJECT_ID` to your project's ID in the build environment.
2. In GitHub → Settings → Secrets and variables → Actions: secret `EXPO_TOKEN` = the access token.
3. Run the workflow **Mobile build (EAS)** (Actions → Run workflow), profile `preview`, platform `all`.
   Builds run only by hand, so the EAS quota is spent on purpose. The button appears once this workflow is on `main`.
4. Open the build on expo.dev from the phone:
   - Android: the `preview` profile makes an APK; install it from the link.
   - iOS: `preview` is an internal (ad hoc) build. Register the iPhone once on expo.dev
     (Devices → Register, a link to open on the phone), then build again. iOS builds need an Apple
     Developer account connected to EAS (credentials are managed by EAS on the first build).
5. `development` builds include the dev client; `production` builds go to the stores (`eas submit`).

## Environment

Set in the build's environment: the Android workflow, or per profile in `eas.json` (`build.<profile>.env`) /
on expo.dev (EAS environment variables) for EAS:

| Variable | What | Default |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | Optional: a server the build is made for (none by default: people type their own on first launch). **Must be the server's `PUBLIC_URL` host** (see below). | `https://agents.example.org` |
| `EAS_PROJECT_ID` | EAS project, for those who build with EAS. | none (this fork has no EAS project yet) |
| `GOOGLE_SERVICES_JSON` | Path to Firebase's `google-services.json` (the Android workflow writes it from a secret): push on Android (FCM). | none |
| `ANDROID_VERSION_CODE` | The build's version code (the Android workflow's run). | from the config |
| `APPLE_TEAM_ID` | The Apple team that signs the iOS app and its share extension (the iOS workflow's secret). | none |
| `IOS_BUILD_NUMBER` | The build's number on iOS (the iOS workflow's run). | from the config |
| `APP_VARIANT` | `development` / `preview` / `production`: name and bundle id suffix, so all three install side by side. | `production` |

Why the API URL must equal the public URL: React Native's WebSocket adds an `Origin` derived from the URL
(`wss://host` → `https://host`). The server accepts a request without `Origin` that carries
`X-Agentes-Client: mobile`, and refuses a foreign `Origin` even with the header. So the app's host must be the
one the server considers its own.

People can point the app at their own server ("Servidor: LazyAgents · Trocar" on sign-in, a QR code from the web
app's "Abrir no celular", or an `lazyagents://connect?server=…` link). The app checks `GET /api/instance` first and,
for the same reason, uses the address the server gives there (its `PUBLIC_URL`); when that address doesn't answer from
the phone, the server is refused with that host in the message. Switching signs out of the previous server. This fork has no
push relay: a self-hosted server pushes only to an app built with its own Firebase project and Apple team
(`FIREBASE_SERVICE_ACCOUNT`, `APNS_KEY`); the store apps get no pushes from it.

Push on the iPhone comes straight from Apple (APNs), with no Expo service in between: the app registers the system's
own device token, its bundle id and whether the build gets its pushes from Apple's sandbox, read from the profile
that signs it (`src/lib/push.ts`). The server sends with an APNs auth key of the team that signs the app (`APNS_KEY`,
`APNS_KEY_ID`, `APNS_TEAM_ID`, and the bundle ids in `APNS_APP_IDS`); the bundle id needs the Push Notifications
capability, and a build made by your own team is pushed by your own server's key.

Server side (not in this folder): Better Auth's Expo plugin trusts `lazyagents://`; Sign in with Apple needs
`APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, and the native iOS button sends an ID
token whose audience is the bundle id `com.llw.lazyagents` (the server's Apple provider must accept it).

## How it fits together

- `app/_layout.tsx`: providers + the session gate (signed out → `app/(auth)`, signed in with an organization →
  `app/(app)`). `app/(auth)`: sign in and sign up (forgot password in place), your server and the QR scanner.
  `app/connect.tsx`: the `lazyagents://connect` confirmation, in either state. The current server: `src/lib/server.ts`.
- `src/providers`: theme, i18n (`@agenteschat/i18n` + `src/i18n/keys.*.ts` under `mobile.*`), React Query, API
  (`useApi()` from `@agenteschat/client`), session (`useSession`), organization (`useOrg`), realtime
  (`useRealtime` → `{ connection, status }`), push (`usePush().ask()`), fonts.
- `src/lib`: auth client (session cookie in SecureStore), API client, WebSocket factory, push registration.
- `src/ui`: the design system for React Native (`import { … } from "@/ui"`).
- `src/features`: the screens and their pure logic (`logic.ts`, tested in `test/features`). Everything comes from the
  API through `@agenteschat/client` hooks, with no workarounds: unread counts and last lines from `GET …/channels` (and
  `useMarkChannelRead` on open), "Trabalhando agora" from `GET …/active-runs` (everyone, not only admins), "Seguir" in a
  thread (`useFollowThread`, live via the `thread.follow` person event), "Fixar" and "Fixadas" (`usePinMessage`,
  `usePins`, live via `message.pinned`/`message.unpinned`), "Lembrar" (`useReminderAction`, time with the device's
  offset and time zone) and "Copiar" (`expo-clipboard`).
- `src/agent`: agents drawn by the single engine (`@agenteschat/ui/agent/engine`) through a recorder + Skia
  replay (`recorder.ts`, `skia-ctx.ts`); one shared ~25 fps clock.
- `src/sky`: sky, fuse, spend bar and plan track as Skia shaders; `math.ts` mirrors the shader and is tested
  against the web's math (`@agenteschat/ui/sky/math`).
- `watch/`: the Apple Watch app (ADR 0279), SwiftUI: `AgentesWatch` (the app), `AgentesWidgets` (complications),
  `Shared` (the agent face from the same engine's numbers, the snapshot, the server client, the shared keychain). The
  phone hands it the session through `modules/watch-link` (`src/features/watch/link.ts`).

## Fonts

`assets/fonts` holds static instances from Google Fonts (all SIL Open Font License, texts in `OFL-*.txt`):
Funnel Display Light (large titles) and Doto at ROND 100, weight 600 (every count). Body and UI text use the
system font (SF Pro / Roboto) at the platform's sizes and follow the person's text size setting: the scale is
`src/ui/type-scale.ts` (HIG text styles on iOS, Material 3 on Android), used through `Text` variants and
`systemText` in `src/ui/Text.tsx`.
React Native has no variable-font axes, so each is a separate file; the family names are the keys in
`src/ui/theme.tsx` (`fonts`). To refresh them, request the same instances from
`https://fonts.googleapis.com/css2?family=Funnel+Display:wght@300&family=Doto:ROND,wght@100,600`
without a browser user agent (it then serves `.ttf`).

## Images

`assets/images/*.png` are placeholders generated from the agent engine's shape and dither (icon 1024, Android
adaptive foreground 1024, splash 512, notification 96 white silhouette). Replace them with the final art at the
same sizes.

## React versions in the workspace

React Native's renderer needs the exact React it was built with (SDK 58: `react@19.3.0`), while the web may
resolve a newer patch at the root. `metro.config.js` resolves `react` and `react-native` from this folder for
every package, so the app bundle has a single React. Hierarchical lookup stays on (Bun's hoisted layout nests
conflicting versions under the packages that need them).

## Android app updates

Android 0.1.2 adds signed updates hosted by the installation's HTTPS server, independently of Firebase.
See [OTA.md](OTA.md) for the same-signature APK requirement, publishing procedure, compatibility checks and phone acceptance.
