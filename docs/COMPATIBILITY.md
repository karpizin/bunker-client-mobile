# Compatibility and release status

[Documentation home](../README.md) · [Build and test](DEVELOPMENT.md)

The mobile app, Bunker AI bundles and Core have independent version numbers. The public app checks the gateway release metadata, not the marketing version of the appliance.

| Target | Public Android source 0.2.3 |
| --- | --- |
| Released Core `>=0.3.0 <0.4.0`, auth and channels API `v1` | Declared gateway contract; test your exact node and device before use. |
| Core 0.4.x / Bunker AI 1.1 | Not supported by 0.2.3. The version check rejects Core 0.4.x. |
| Bunker AI 1.2 | No public mobile compatibility claim. The installed 1.2 bundle needs its own verification. |
| iPhone or iPad | No iOS project or distributable build in this repository. |
| Store or signed release APK | Not currently distributed. Local debug builds are available from source. |

The machine-readable source of truth is [contracts/release.json](../contracts/release.json). The [client compatibility check](../src/services/compatibility.ts) also validates the component name and API versions, not just the version string.

## Feature status

| Feature | What to expect |
| --- | --- |
| Text chat and channels | Implemented in the app against the gateway's channel API. The node owns the history. |
| Account and session | Implemented. The phone does not bypass gateway registration or authorization rules. A first-owner bootstrap token is not supported in this client version. |
| Endpoint selection | First-run automatic discovery is limited. Manual host/port settings require a successful sign-in first. The public build does not support remote or cross-subnet discovery. |
| Voice | Client capture and playback paths exist. The public Android manifest does not request microphone permission, so do not assume push-to-talk works on a device. |
| System status | The view reads the legacy `/api/status` route. A gateway without that route will not show the expected metrics. |
| Maps and GPS navigation | Not a feature of this app. |
| Offline | No Internet is required once a compatible local node is available. The client is not an offline inference app and has no disconnected command queue. |

**Evidence boundary:** building an APK, exercising a gateway contract and running on a real phone are separate checks. For a new compatibility claim, test the exact client revision against the exact installed bundle on Android: connect, sign in, send a message, reload history, reconnect and sign out. Verify microphone and spoken output separately if they are part of the claim.
