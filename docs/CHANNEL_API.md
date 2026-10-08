# Bunker AI: Mobile <-> OpenClaw Channels Spec (v1)

This document defines how the mobile app should connect to OpenClaw using a **multi-channel conversation model** instead of a single global chat.

**Key requirement:** each channel is an isolated conversation context. Switching channels means switching the active context completely.

**Related:** [OPENCLAW_ASSISTANT_STACK.md](./OPENCLAW_ASSISTANT_STACK.md), [MCP_TOOL_CONTRACT.md](./MCP_TOOL_CONTRACT.md).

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

## 3. API contract (mobile channel adapter in OpenClaw)

### 3.1 Create channel

- `POST /channels/mobile`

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

- `GET /channels/mobile`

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

- `POST /channels/mobile/{channel_id}/messages`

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

- `GET /channels/mobile/{channel_id}/events?cursor=ev_8841`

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

- `GET /channels/mobile/{channel_id}/stream` (SSE) or `WS /channels/mobile/{channel_id}/ws`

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

## 7. Mobile app changes (current prototype)

Current prototype uses one chat and posts directly to Bunker `/api/chat`. To align with OpenClaw channel workflow:

1. Replace single-chat service with channel-aware OpenClaw API client.
2. Add channel list screen and active channel selector.
3. Keep local cached history keyed by `channel_id`.
4. Route all send/receive through `/channels/mobile/{channel_id}/...`.
5. Keep voice pipeline but bind STT/TTS events to active `channel_id`.

---

## 8. Minimal migration plan

1. **Phase 1:** Add channel list + local state in mobile UI.
2. **Phase 2:** Introduce OpenClaw mobile channel adapter API.
3. **Phase 3:** Move chat transport from Bunker `/api/chat` to OpenClaw channel endpoints.
4. **Phase 4:** Enable per-channel policy and memory scope.
5. **Phase 5:** Add realtime stream (SSE/WS) as optional upgrade.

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
