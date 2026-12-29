# Connect a phone

[Documentation home](../README.md) · [На русском](../README.ru.md)

This guide covers the **0.2.5 Android development candidate**. See [compatibility](COMPATIBILITY.md) for version and device verification status.

## Before you start

- A running Bunker AI node with **Core 0.3.x, 0.4.x or 0.5.x**, auth API **v1** and channels API **v1**.
- An Android device and a [debug APK from CI or a local build](DEVELOPMENT.md#android-apk).
- An existing account, an invitation, or the node-issued one-time setup code if you are creating the first owner.
- A trusted Wi-Fi network shared with the node, or the node's own access point, and the node's **phone entrance** switched on (`lan-ingress enable phones`). A host bound to its own loopback address is not visible from the phone.

**The connection is not encrypted.** Passwords and messages are protected by the Wi-Fi password alone, and another device in the same network can pretend to be the node. Use your own network with people you trust, not a hotel or office network. Do not expose the node to the Internet.

## First connection

1. Connect the phone and the node to the same trusted, isolated network. Internet access is not needed for the app to talk to the node.
2. Start the app. It searches the network and opens the node when there is one; with several nodes it shows a list. If nothing is found, enter the address, for example `192.168.8.10`. The app adds the port 8787.
3. Sign in, accept an invitation, or use the node's one-time setup code when prompted. After sign-in, **Настройки → Другой адрес узла** returns to the connection screen.
4. Open a chat, send a short test message, and verify that its reply and history survive reopening the app.

To add a person, the administrator opens **Настройки → Пригласить человека** and sends the code or reads it aloud. It works once, for an ordinary user, for 72 hours. The invited person connects to the same Wi-Fi, starts the app and chooses **У меня есть приглашение**. The code is shown once; if it is lost, create another.

**Mac mini as a host:** the phone only needs a reachable gateway in the same LAN; it does not care whether that LAN came from a router or the Mac. A Mac-hosted Wi-Fi network does not itself expose a gateway bound to `localhost`. The node's `lan-ingress` does that. This repository does not configure the node or an access point.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The node does not appear | Check that the phone is in the node's network and that the phone entrance is on. A guest network usually keeps devices apart. Subnets larger than 254 addresses are searched only next to the phone's own address: enter the address by hand. |
| "Another node answers at this address" | The router gave the address to another node. Search again or enter the address again. |
| Sign-in is asked again | A session belongs to the node's address. Reserve the address in the router. |
| The gateway is incompatible | Check the installed Core version and API versions. See [version status](COMPATIBILITY.md). |
| The first-owner setup code is rejected | Get the current code from the local node. Do not use an invitation in place of it or disable bootstrap protection. |
| An HTTP address is rejected | HTTP is accepted only for private addresses and `.local` names. Anything else needs HTTPS. |
| Text works but voice does not | Check microphone permission and the node's speech services. See [feature status](COMPATIBILITY.md#feature-status). |
| A session from an old app version is missing | 0.2.4 binds sessions to the selected address. Sign in again rather than moving a token between nodes. |

When reporting a connection issue, include the **client version, Core version, Android version and the failed step**, but not an invite, token, password, a private hostname or the full contents of logs.
