# Bunker AI Mobile

![Bunker AI Mobile: an Android companion talks over private Wi-Fi to a Bunker AI node that runs inference and voice services.](docs/assets/mobile-overview.svg)

[Русская версия](README.ru.md) · [Connect a phone](docs/CONNECT.md) · [Build Android](docs/DEVELOPMENT.md) · [Compatibility](docs/COMPATIBILITY.md)

**An Android companion for a local Bunker AI node.** The phone is the interface; the node runs the model, keeps conversations, and handles speech. No cloud account is needed for local operation, but the phone still needs to reach the node over the network.

> **Android development candidate: v0.2.5.** It targets Core **0.3.x, 0.4.x and 0.5.x**, with auth and channels API **v1**. The Bunker AI 1.1 Core, the 1.2 development baseline and Core 0.5.5 (Bunker AI 1.3) have passed contract testing; a final device test against the installed bundles is still separate. This branch does not distribute a release APK or an iOS build. See [compatibility](docs/COMPATIBILITY.md).

## What is in the app

| Area | What the source includes |
| --- | --- |
| Chat | Text conversations, channel switching, history from the node and live events |
| Accounts | Sign-in, server-controlled registration and session storage |
| Connection | Finds the node in the current Wi-Fi network, connects over local HTTP; manual address entry before sign-in |
| Voice and status | Push-to-talk, playback and gateway readiness. These still need [device and bundle verification](docs/COMPATIBILITY.md#feature-status). |

This repository builds the phone app only. It does not install a Bunker AI node, ship a model or maps, or turn the host computer into a Wi-Fi access point.

## Start here

| If you want to... | Read |
| --- | --- |
| Use the phone as a terminal for an existing node | [Connect a phone](docs/CONNECT.md) |
| Compile the app or run its tests | [Build and test](docs/DEVELOPMENT.md) |
| Understand data flow and API boundaries | [Architecture](docs/ARCHITECTURE.md) · [Channel API v1](docs/CHANNEL_API.md) |
| Check a version or decide whether to deploy | [Compatibility and limitations](docs/COMPATIBILITY.md) |
| Submit a change or report a security issue | [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) |

### Android debug APK

Download `bunker-client-mobile-android-debug-<commit>` from **Artifacts** in a successful [CI run](https://github.com/karpizin/bunker-client-mobile/actions/workflows/ci.yml?query=branch%3Adevelop+event%3Apush) on `develop`. The archive contains `app-debug.apk`; sign in to GitHub to download it.

To build it locally with Node.js 22, JDK 21 and Android SDK 36 installed:

```sh
npm ci
npm run build
npx cap sync android
(cd android && ./gradlew assembleDebug)
```

The local output is `android/app/build/outputs/apk/debug/app-debug.apk`. It is a **debug build**, not a distribution release. See [setup and verification](docs/DEVELOPMENT.md) for details.

The source is publicly readable. A project license has not been published in this repository.
