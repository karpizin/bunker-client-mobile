# Connect a phone

[Documentation home](../README.md) · [На русском](../README.ru.md)

This guide covers the **0.2.5 Android development candidate**. See [compatibility](COMPATIBILITY.md) for version and device verification status.

## Before you start

- A running Bunker AI node with **Core 0.3.x, 0.4.x or 0.5.x**, auth API **v1** and channels API **v1**.
- An Android device and a [debug APK from CI or a local build](DEVELOPMENT.md#android-apk).
- An existing account, an invitation, or the node-issued one-time setup code if you are creating the first owner.
- A trusted local network and a reachable **HTTPS gateway endpoint** with a certificate trusted by the phone. A host bound to its own loopback address is not visible from the phone.

Do not expose a gateway port to the Internet or disable certificate verification. If you use a local CA, add only the CA you explicitly trust to the Android device. The gateway address must match the certificate identity.

## First connection

1. Connect the phone and the node to the same trusted, isolated network. Internet access is not needed for the app to talk to the node.
2. Start the app. It tries `https://bunker.local` when no address is saved. Before signing in, you can enter another address, for example `https://192.168.8.1:8443`. That IP is an example, not the default.
3. Sign in, accept an invitation, or use the node's one-time setup code when prompted. After sign-in, **Настройки → Другой адрес узла** returns to the connection screen.
4. Open a chat, send a short test message, and verify that its reply and history survive reopening the app.

**Mac mini as a host:** the phone only needs a reachable gateway in the same LAN; it does not care whether that LAN came from a router or the Mac. A Mac-hosted Wi-Fi network does not itself expose a gateway bound to `localhost`. If the node is loopback-only, an operator must provision a trusted LAN HTTPS entry point. This repository does not configure macOS, an access point or a LAN entry point.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The node does not appear | Try its real HTTPS address. Check network isolation, the port and the certificate. If the node is loopback-only, the phone has no path to it. |
| The gateway is incompatible | Check the installed Core version and API versions. See [version status](COMPATIBILITY.md). |
| The first-owner setup code is rejected | Get the current code from the local node. Do not use an invitation in place of it or disable bootstrap protection. |
| An HTTP address is rejected | HTTPS is required for LAN connections. Only loopback HTTP is accepted for local development; `localhost` on the phone is not the Mac. |
| Text works but voice does not | Check microphone permission and the node's speech services. See [feature status](COMPATIBILITY.md#feature-status). |
| A session from an old app version is missing | 0.2.4 binds sessions to the selected address. Sign in again rather than moving a token between nodes. |

When reporting a connection issue, include the **client version, Core version, Android version and the failed step**, but not an invite, token, password, a private hostname or the full contents of logs.
