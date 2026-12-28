# Architecture

[Documentation home](../README.md) · [Channel API v1](CHANNEL_API.md)

Bunker AI Mobile is a React/TypeScript interface packaged with Capacitor for Android. It is not the inference runtime or an installer for the host.

```mermaid
flowchart LR
    Phone["Android phone<br/>React UI · Capacitor"]
    Gateway["Local Bunker AI Gateway<br/>auth · channels · events"]
    Engine["Local model and voice services"]
    History["User workspace and conversation history"]
    Phone <-->|"LAN connection"| Gateway
    Gateway --> Engine
    Gateway --> History
```

## From startup to a message

1. [App.tsx](../src/App.tsx) loads the saved node or [searches](../src/services/node-finder.ts) the current network through the native [NodeFinder](../android/app/src/main/java/ai/bunker/mobile/NodeFinderPlugin.java) plugin. The [connection screen](../src/pages/ConnectPage.tsx) accepts a different [gateway origin](../src/services/gateway-origin.ts) before sign-in.
2. The [compatibility check](../src/services/compatibility.ts) reads `/version` and requires the Core component and matching auth and channels API versions. The client also checks gateway health.
3. [Auth](../src/services/auth.ts) signs in against `/v1/auth/*`. The Android app uses a secure storage plugin for its session token; the browser preview uses session storage. The session is bound to the selected address and is verified with the node before channel history is shown.
4. [Gateway API](../src/services/api.ts) loads the account's channels, submits messages, and reads live server-sent events or polls the events API. The node, not the phone, owns the durable conversation.
5. [Voice](../src/services/voice.ts) sends recorded audio to the gateway and receives synthesized audio. Speech processing stays on the node; [device and endpoint limitations](COMPATIBILITY.md#feature-status) still apply.

## Where to change things

| Path | Responsibility |
| --- | --- |
| [src/pages](../src/pages) | Chat, authentication, settings and status screens |
| [src/services](../src/services) | Network, version checks, authentication, preferences and voice |
| [android](../android) | Native packaging, permissions and Android build settings |
| [contracts/release.json](../contracts/release.json) | Client release metadata and Core dependency bounds |
| [tests](../tests) | Unit checks for compatibility, endpoint validation and auth policy |
| [.github/workflows](../.github/workflows) | Public build and security checks, without credentials for private Core |

At-rest token storage is not transport security. LAN connections use HTTP and rely on the Wi-Fi password; see [Security](../SECURITY.md) for the practical boundary when testing this branch.
