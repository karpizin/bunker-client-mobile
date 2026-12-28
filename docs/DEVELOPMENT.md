# Build and test

[Documentation home](../README.md) · [Contributing](../CONTRIBUTING.md)

## Prerequisites

| Tool | Used for |
| --- | --- |
| Node.js **22** and npm | Installing the lockfile, Vite, TypeScript and tests |
| JDK **21** | The Android Gradle build |
| Android SDK Platform **36** | Compiling Android and its dependencies |
| A test device or emulator on Android **7.0 / API 24** or newer | Installation and device-level checks |

Point `JAVA_HOME` at your JDK and `ANDROID_HOME` at your Android SDK. With a registered JDK on macOS, a common setup is:

```sh
export JAVA_HOME="$(/usr/libexec/java_home -v 21)"
export ANDROID_HOME="$HOME/Library/Android/sdk"
java -version
node --version
```

## Android APK

Open a successful [CI run on develop](https://github.com/karpizin/bunker-client-mobile/actions/workflows/ci.yml?query=branch%3Adevelop+event%3Apush), sign in to GitHub, and download `bunker-client-mobile-android-debug-<commit>` under **Artifacts**. Unzip it to get `app-debug.apk`. The artifact is kept for 30 days and is not a GitHub Release asset.

To build the same debug variant locally:

```sh
npm ci
npm run build
npx cap sync android
(cd android && ./gradlew assembleDebug)
```

The local output is `android/app/build/outputs/apk/debug/app-debug.apk`. Install debug builds only on a test device you control. The debug signature is not a Play Store or release signature and can differ across CI runs or local machines. Android may reject an update over an app signed with another key; use a clean test device or emulator rather than removing an app with data you need.

`scripts/android-smoke.sh APK OUTPUT_DIR` installs the APK on a running emulator and checks that it finds a stand-in node in the emulated Wi-Fi network. CI runs it with every APK it builds.

Run `npx cap sync android` after rebuilding the web assets and before rebuilding Android; Gradle packages the assets that have already been synced.

## Fast local checks

```sh
npm run release:check
npm test
npm run lint
npm run build
npm run audit:runtime
npm run audit:tooling
```

`npm run dev` is useful for browser UI work. It does not start a gateway, and a working preview does not exercise the Android WebView, native storage or microphone. To verify a real flow, follow the [connection guide](CONNECT.md) on an isolated compatible node.

## What CI covers

| Check | Evidence |
| --- | --- |
| Public pull request CI | Version metadata, unit tests, lint, web build, dependency audits and Capacitor sync |
| Code pushes to `develop` or `main`, version tags, scheduled and manual CI runs | Build with JDK 21 and upload the debug APK. No installation on a phone. |
| Public security workflow | Secret and dependency scans, static security analysis, and the main-branch promotion rule |
| Private Core CI | Gateway contract against real isolated Core fixtures. It does not require a Core deploy key in the public mobile repository. |

`npm run contract:gateway -- http://127.0.0.1:8080` is a **local fixture test**. It creates a test user and changes channels. Point it only at a disposable Core with empty state, never an installed or production node. If the fixture requires a first-owner code, pass its disposable value via `MOBILE_CONTRACT_BOOTSTRAP_TOKEN` in the test process environment. Never use a production setup code.
