# Bunker AI Channel API Specification (v1)

This document defines the versioned multi-channel API shared by Bunker Console,
Bunker Mobile and compatible local clients. The gateway owns transport and
channel persistence; the configured agent runtime processes each message.

**Key requirement:** each channel is an isolated conversation context. Switching channels means switching the active context completely.

**Canonical core contract:** [`CHANNEL_API_SPEC.md`](https://github.com/karpizin/bunker-ai/blob/main/docs/foundation/CHANNEL_API_SPEC.md). Related runtime contracts remain in the core repository.

---

## 1. Product behavior

- Mobile UI shows a list of channels (like topic-based chats).
- Each channel has its own:
  - message history;
  - context window lifecycle;
  - memory namespace policy;
  - optional permissions profile (e.g. safe/home/admin).
- Switching channel `A -> B` must not carry short-term chat history from `A` into `B`.
- Long-term memory sharing is configurable:
  - default: shared user memory, isolated recent context;
  - optional strict mode: per-channel memory namespaces.

---

## 2. Channel model

### 2.1 Channel entity

```json
{
  "channel_id": "ch_home_ops",
  "title": "Home Ops",
  "topic": "Home automation and status",
  "mode": "assistant",
  "policy_profile": "home_safe",
  "memory_scope": "shared_user",
  "created_at": "2026-04-13T13:00:00Z",
  "updated_at": "2026-04-13T13:25:10Z"
}
```

### 2.2 Recommended default channels

- `General`
- `Home Ops`
- `Knowledge / Wiki`
- `Projects`
- `Diagnostics`

These are UX defaults only; users can create custom channels.

---

## 3. Versioned gateway API contract

The canonical base path is `/v1/channels`. Core temporarily exposes
`/channels/mobile` as a compatibility alias for clients released before this
contract was versioned. New clients must not use the legacy path.

### 3.1 Create channel

- `POST /v1/channels`

Request:

```json
{
  "title": "Home Ops",
  "topic": "Home automation and status",
  "policy_profile": "home_safe",
  "memory_scope": "shared_user"
}
```

Response:

```json
{
  "channel_id": "ch_home_ops",
  "created_at": "2026-04-13T13:00:00Z"
}
```

### 3.2 List channels

- `GET /v1/channels`

Response:

```json
{
  "channels": [
    {
      "channel_id": "ch_general",
      "title": "General",
      "updated_at": "2026-04-13T13:20:00Z"
    }
  ]
}
```

### 3.3 Send message to channel

- `POST /v1/channels/{channel_id}/messages`

Request:

```json
{
  "message_id": "msg_01963",
  "role": "user",
  "text": "What is current storage room temperature?",
  "client_ts": "2026-04-13T13:21:15Z"
}
```

Response:

```json
{
  "accepted": true,
  "event_cursor": "ev_8841"
}
```

### 3.4 Receive events (polling mode)

- `GET /v1/channels/{channel_id}/events?cursor=ev_8841`

Response:

```json
{
  "events": [
    { "type": "assistant_typing", "ts": "2026-04-13T13:21:16Z" },
    { "type": "assistant_message", "text": "Current temperature is 19.8 C.", "ts": "2026-04-13T13:21:20Z" }
  ],
  "next_cursor": "ev_8845"
}
```

### 3.5 Receive events (realtime mode, optional)

- `GET /v1/channels/{channel_id}/stream` (SSE) or `WS /v1/channels/{channel_id}/ws`

Use realtime only when network is stable; polling remains mandatory fallback.

---

## 4. Context isolation rules

On each inbound user message, OpenClaw runtime must load context from the selected `channel_id` only:

- include channel system prompt/profile;
- include channel-local recent transcript;
- include channel-approved memory retrieval results;
- exclude recent transcript from all other channels.

This guarantees deterministic context switching in the mobile UX.

---

## 5. Memory policies

`memory_scope` values:

- `shared_user` (default): user memory is global, but conversational transcript is channel-local.
- `channel_local`: both transcript and memory retrieval/write are scoped to channel namespace.
- `read_shared_write_local`: reads global memory, writes channel-tagged memory only.

For sensitive channels (`Diagnostics`, `Admin`), prefer `channel_local`.

---

## 6. Safety and permissions per channel

`policy_profile` should drive tool permissions:

- `general_safe`: read-heavy tools only (knowledge, status).
- `home_safe`: read + low-risk home actions with confirmation.
- `admin`: advanced tools, strict confirmation and audit.
- `group_safe`: if shared device mode is added, disable memory writes by default.

---

## 7. Client behavior

Console and mobile clients use channel-aware state and keep local cached history
keyed by `channel_id`:

1. Load or create a channel before sending messages.
2. Keep an explicit active channel selector.
3. Route all send/receive through `/v1/channels/{channel_id}/...`.
4. Bind STT/TTS events to the active `channel_id`.
5. Use `/api/chat` only as a temporary fallback for old core releases.

---

## 8. Migration status

1. **Complete:** channel list, local state and isolated event history.
2. **Complete:** versioned gateway routes plus legacy alias.
3. **Complete:** console and mobile transport use `/v1/channels`.
4. **Pending:** enforce per-channel policy and memory scope.
5. **Pending:** add realtime stream (SSE/WS) as an optional upgrade.

---

## 9. Acceptance criteria

- User can create and switch channels.
- Messages in channel `A` never appear in channel `B`.
- Assistant behavior and context differ by channel profile.
- Channel switch latency is low enough for regular use (<300 ms local list/switch action target).
- Audit logs include `channel_id` for all tool invocations.

---

## 10. Change Log

- **2026-04-13:** Initial mobile multi-channel context isolation spec for OpenClaw integration.
- **2026-10-08:** Promoted `/v1/channels` to the shared client contract and retained `/channels/mobile` as a migration alias.
