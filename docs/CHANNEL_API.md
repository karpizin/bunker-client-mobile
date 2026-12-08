# Bunker AI Channel API Specification (v1)

[Documentation home](../README.md) · [Mobile compatibility](COMPATIBILITY.md)

This document defines the versioned multi-channel API shared by Bunker Console,
Bunker Mobile and compatible local clients. The gateway owns transport and
channel persistence; the configured agent runtime processes each message.

**Key requirement:** a user's channel history is server-authoritative and
available to every authenticated client. The default hybrid mode can use
bounded relevant same-user context; `channel_local` remains strictly isolated.

This is the gateway API contract, not a claim that every endpoint has a screen in the mobile app. The canonical Core specification and related runtime contracts live in the private Core repository.

---

## 1. Product behavior

- Mobile UI shows a list of channels (like topic-based chats).
- Each channel has its own:
  - message history;
  - context window lifecycle;
  - memory namespace policy;
  - optional permissions profile (e.g. safe/home/admin).
- Switching channel `A -> B` does not copy the complete transcript from `A`.
- Default `hybrid` mode may retrieve a bounded relevant fragment from another
  channel owned by the same user.
- `continue_from_channel_id` explicitly carries recent task context.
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
  "context_mode": "hybrid",
  "continue_from_channel_id": "ch_previous_task",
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
  "memory_scope": "shared_user",
  "context_mode": "hybrid",
  "continue_from_channel_id": ""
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
  "active_channel_id": "ch_general",
  "channels": [
    {
      "channel_id": "ch_general",
      "title": "General",
      "updated_at": "2026-04-13T13:20:00Z"
    }
  ]
}
```

### 3.3 Select active channel

- `PUT /v1/channels/{channel_id}/active`

The active channel belongs to the authenticated user and is shared across that
user's web, mobile and voice sessions.

### 3.4 Send message to channel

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

### 3.5 Receive events (polling mode)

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

### 3.6 Receive events (realtime mode)

- `GET /v1/channels/{channel_id}/stream?cursor=ev_8841` (SSE)

SSE uses durable event IDs and reconnect cursors. Polling remains a compatibility fallback.

---

## 4. Context isolation rules

On each inbound message, runtime builds bounded context:

- include channel system prompt/profile;
- include channel-local recent transcript;
- include channel-approved memory retrieval results;
- include an explicitly linked continuation channel when configured;
- in `hybrid`, optionally include relevant history from another channel owned
  by the same user, excluding `channel_local` channels;
- always exclude all other users.

`isolated` disables automatic cross-channel retrieval.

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

The gateway is authoritative for channels, active selection and history:

1. Restore `active_channel_id` after authentication.
2. Persist explicit switches through `PUT /v1/channels/{id}/active`.
3. Route all send/receive through `/v1/channels/{channel_id}/...`.
4. Bind STT/TTS events to the active `channel_id`.
5. Never display another user's local cache before authentication completes.

---

## 8. Migration status

1. **Complete:** canonical server-side channels and messages.
2. **Complete:** authenticated multi-user isolation and revocable sessions.
3. **Complete:** hybrid same-user context with private-channel exclusion.
4. **Complete:** durable SSE plus polling fallback.
5. **Complete:** active conversation synchronization across clients.
6. **Pending:** memory management UI, summaries and compaction.

---

## 9. Acceptance criteria

- User can create and switch channels.
- A second session of the same user restores the active channel and history.
- Another user cannot list, read, activate or stream that channel.
- Private `channel_local` content never enters hybrid retrieval.
- Assistant behavior and context differ by channel profile.
- Channel switch latency is low enough for regular use (<300 ms local list/switch action target).
- Audit logs include `channel_id` for all tool invocations.

---

## 10. Change Log

- **2026-04-13:** Initial mobile multi-channel context isolation spec for OpenClaw integration.
- **2026-10-08:** Promoted `/v1/channels` to the shared client contract and retained `/channels/mobile` as a migration alias.
- **2026-10-08:** Added hybrid same-user continuity, durable SSE and
  server-authoritative active conversation synchronization.
