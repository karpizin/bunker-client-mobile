# Connect a phone

[Documentation home](../README.md) · [На русском](../README.ru.md)

This guide covers the public Android source, **0.2.3**. Check [compatibility](COMPATIBILITY.md) first. If your node comes from a Bunker AI 1.1 or 1.2 install, this is not the right client build.

## Before you start

- A running Bunker AI node with **Core 0.3.x**, auth API **v1** and channels API **v1**.
- An Android device and a [locally built debug APK](DEVELOPMENT.md#android-apk).
- An existing account or an invitation from the node owner.
- A trusted local network that allows the phone to reach the node. A host bound to its own loopback address is not visible from the phone.

Do not expose a gateway port to the Internet, change WebView security settings, or give this legacy build credentials for a production account. Its gateway client is hardcoded to HTTP and does not provide transport encryption on shared Wi-Fi.

## First connection

1. Connect the phone and the node to the same trusted, isolated network. Internet access is not needed for the app to talk to the node.
2. Start the app. Initially it checks `bunker.local:8080`, then a limited set of common LAN addresses. This is not automatic discovery across every subnet.
3. If the node is found, sign in. An invite flow is available for servers that require it. After sign-in, open **Настройки** to change the saved host and gateway port.
4. Open a chat, send a short test message, and verify that its reply and history survive reopening the app.

**Mac mini as a host:** the phone only needs a reachable gateway in the same LAN; it does not care whether that LAN came from a router or the Mac. A Mac-hosted Wi-Fi network does not itself expose a gateway bound to `localhost`. This repository does not configure macOS, an access point or a LAN entry point. If the gateway is loopback-only or the bundle exposes only HTTPS, use a compatible client or an already supported interface rather than weakening the host configuration.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| `Сервер недоступен` or no node appears | Verify the node release, the local address, the app's default port, and that the phone is not on an isolated guest network. On first run, manual settings are not available until authentication; an arbitrary address is not a supported first-run fallback in 0.2.3. |
| The node is on Bunker AI 1.1/1.2 | The old client accepts released Core 0.3.x only. Use the interface shipped with the node. See [version status](COMPATIBILITY.md). |
| Registration asks for a setup token | This client does not submit the newer first-admin setup token. Complete initial setup with the interface shipped by your node; do not disable bootstrap protection. |
| Android refuses the HTTP connection | This build may be blocked by Android or WebView transport policy. Do not enable cleartext or mixed content to work around it. |
| Text works but voice or system status does not | The screen and voice controls exist, but gateway endpoints and microphone permissions differ. Verify text chat separately; see [feature status](COMPATIBILITY.md#feature-status). |

When reporting a connection issue, include the **client version, Core version, Android version and the failed step**, but not an invite, token, password, a private hostname or the full contents of logs.
