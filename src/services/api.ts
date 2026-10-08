// BunkerAI Mobile — Gateway API service
import type { SystemStatus } from '../types';
import { assertGatewayCompatibility } from './compatibility';

let baseUrl = '';

export function setGatewayBase(host: string, port: number) {
  baseUrl = `http://${host}:${port}`;
}

export function getGatewayBase(): string {
  return baseUrl;
}

interface OpenClawEvent {
  type?: string;
  text?: string;
  message?: string;
}

function extractAssistantMessage(events: OpenClawEvent[]): string | null {
  for (const event of events) {
    if (event.type === 'assistant_message' && typeof event.text === 'string' && event.text.trim()) {
      return event.text;
    }
    if (typeof event.message === 'string' && event.message.trim()) {
      return event.message;
    }
    if (typeof event.text === 'string' && event.text.trim()) {
      return event.text;
    }
  }
  return null;
}

async function pollChannelEvents(channelId: string, initialCursor: string | null): Promise<string | null> {
  let cursor = initialCursor;
  const deadline = Date.now() + 15000;

  while (Date.now() < deadline) {
    const qp = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
    const res = await fetch(`${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/events${qp}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return null;
    }

    const data = await res.json();
    const events = Array.isArray(data.events) ? (data.events as OpenClawEvent[]) : [];
    const msg = extractAssistantMessage(events);
    if (msg) return msg;

    cursor = typeof data.next_cursor === 'string' ? data.next_cursor : cursor;
    await new Promise((resolve) => setTimeout(resolve, 600));
  }

  return null;
}

export async function fetchStatus(): Promise<SystemStatus> {
  const res = await fetch(`${baseUrl}/api/status`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Status failed: ${res.status}`);
  return res.json();
}

export async function checkHealth(): Promise<boolean> {
  try {
    await assertGatewayCompatibility(baseUrl);
    const res = await fetch(`${baseUrl}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendChat(message: string, channelId: string): Promise<string> {
  await assertGatewayCompatibility(baseUrl);
  // Preferred flow: versioned channel API with topic-based context isolation.
  try {
    const openClawRes = await fetch(`${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message_id: `m-${Date.now()}`,
        role: 'user',
        text: message,
        client_ts: new Date().toISOString(),
      }),
    });

    if (openClawRes.ok) {
      const data = await openClawRes.json();
      // Adapter can return immediate response in bootstrap mode.
      if (typeof data.assistant_message === 'string' && data.assistant_message.trim()) {
        return data.assistant_message;
      }
      if (typeof data.response === 'string' && data.response.trim()) {
        return data.response;
      }

      // Preferred async flow: poll channel events for assistant response.
      const eventCursor = typeof data.event_cursor === 'string' ? data.event_cursor : null;
      const polledResponse = await pollChannelEvents(channelId, eventCursor);
      if (polledResponse) return polledResponse;

      return 'Сообщение доставлено в OpenClaw канал. Ответ еще не получен.';
    }
  } catch {
    // Fallback to legacy Bunker path below.
  }

  // Backward-compatible fallback: direct Bunker chat endpoint.
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Chat failed: ${res.status}`);
  return data.response || 'Пустой ответ от gateway.';
}
