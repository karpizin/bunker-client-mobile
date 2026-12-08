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

```sh
npm ci
npm run build
npx cap sync android
(cd android && ./gradlew assembleDebug)
```

The output is `android/app/build/outputs/apk/debug/app-debug.apk`. Install it only on a test device you control. The debug signature is for local testing; it is not a Play Store or release signature. This repository does not distribute an APK.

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
| Scheduled or manually triggered Android job | Builds a debug APK with JDK 21; does not install the APK on a phone |
| Public security workflow | Secret and dependency scans, static security analysis, and the main-branch promotion rule |
| Private Core CI | Gateway contract against real isolated Core fixtures. It does not require a Core deploy key in the public mobile repository. |

`npm run contract:gateway -- http://127.0.0.1:8080` is a **legacy local fixture test**. It creates test users and changes channels. Point it only at a disposable Core 0.3.x instance with empty test state, never an installed or production node. Newer Core compatibility is checked in the private Core suite; passing that suite does not by itself change the public app's [supported versions](COMPATIBILITY.md).
