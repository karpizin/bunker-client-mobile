# Compatibility and release status

[Documentation home](../README.md) · [Build and test](DEVELOPMENT.md)

The mobile app, Bunker AI bundles and Core have independent version numbers. The public app checks the gateway release metadata, not the marketing version of the appliance.

| Target | Android development candidate 0.2.5 |
| --- | --- |
| Released Core `>=0.3.0 <0.6.0`, auth and channels API `v1` | Declared gateway contract; test your exact node and device before use. |
| Bunker AI 1.1 | Contract tested against its Core 0.4.12 source. Connection to a clean installed bundle on an Android phone has not been qualified. |
| Bunker AI 1.2 | Contract tested against the Core development baseline. The final 1.2 bundle still needs its own verification. |
| Bunker AI 1.3 | Contract tested against Core 0.5.5 source. Versions up to 0.2.4 refuse Core 0.5. Connection to an installed 1.3 bundle on a phone has not been qualified. |
| iPhone or iPad | No iOS project or distributable build in this repository. |
| Store or signed release APK | Not currently distributed. [Debug APKs](DEVELOPMENT.md#android-apk) are available from CI and can also be built locally. |

The machine-readable source of truth is [contracts/release.json](../contracts/release.json). The [client compatibility check](../src/services/compatibility.ts) also validates the component name and API versions, not just the version string.

## Feature status

| Feature | What to expect |
| --- | --- |
| Text chat and channels | Implemented in the app against the gateway's channel API. The node owns the history. |
| Account and session | The client handles both ordinary invites and the one-time first-owner setup code. An administrator can create an invitation for an ordinary user. A saved session is usable only at the same gateway address. |
| Endpoint selection | Listens for `_bunker._tcp` and asks every address of the current subnet for the node marker. Another address can be entered before sign-in. Needs the node's `lan-ingress` (Core 1.4 line). |
| Voice | Capture and playback paths and Android microphone permission are present. A native-device voice check is still required. |
| System status | Gateway readiness and dependency health are displayed separately from basic connectivity. |
| Maps and GPS navigation | Not a feature of this app. |
| Offline | No Internet is required once a compatible local node is available. The client is not an offline inference app and has no disconnected command queue. |

**Evidence boundary:** gateway contract tests and a browser smoke test covered sign-in, chat, history, status and logout on isolated Core instances. Neither a browser run nor a debug APK build replaces a test on a real Android phone over LAN. Verify microphone and audio separately if they are part of the claim.
