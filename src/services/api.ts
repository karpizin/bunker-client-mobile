// BunkerAI Mobile — Gateway API service
import type { Channel, ChatMessage, SystemStatus } from '../types';
import { assertGatewayCompatibility } from './compatibility';

let baseUrl = '';

export function setGatewayBase(host: string, port: number) {
  baseUrl = `http://${host}:${port}`;
}

export function getGatewayBase(): string {
  return baseUrl;
}

interface OpenClawEvent {
	id?: string;
	message_id?: string;
	type?: string;
	text?: string;
	message?: string;
	ts?: string;
}

export function subscribeChannelEvents(channelId: string, onMessage: (message: ChatMessage) => void): () => void {
	if (typeof EventSource === 'undefined') return () => {};
	const source = new EventSource(`${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/stream`);
	source.onmessage = (message) => {
		try {
			const event = JSON.parse(message.data) as OpenClawEvent;
			if (!event.text?.trim()) return;
			const sender = event.type?.startsWith('user_')
				? 'user'
				: event.type === 'assistant_message'
					? 'agent'
					: event.type === 'system_error'
						? 'system'
						: null;
			if (!sender) return;
			onMessage({
				id: event.message_id || event.id || `stream-${Date.now()}`,
				sender,
				text: event.text,
				timestamp: event.ts ? Date.parse(event.ts) : Date.now(),
			});
		} catch {
			// EventSource reconnects and the gateway replays durable events.
		}
	};
	return () => source.close();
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
	const deadline = Date.now() + 120000;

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

function streamChannelEvents(channelId: string, cursor: string | null): Promise<string | null> {
	if (typeof EventSource === 'undefined') return Promise.resolve(null);
	return new Promise((resolve) => {
		const qp = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
		const source = new EventSource(`${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/stream${qp}`);
		const timeout = window.setTimeout(() => {
			source.close();
			resolve(null);
		}, 120000);
		const finish = (value: string | null) => {
			window.clearTimeout(timeout);
			source.close();
			resolve(value);
		};
		source.onmessage = (message) => {
			try {
				const event = JSON.parse(message.data) as OpenClawEvent;
				if (event.type === 'assistant_message' && event.text?.trim()) {
					finish(event.text);
				} else if (event.type === 'system_error') {
					finish(null);
				}
			} catch {
				// Ignore malformed events and keep the durable stream open.
			}
		};
		source.onerror = () => finish(null);
	});
}

type GatewayChannel = {
	channel_id: string;
	title: string;
	topic?: string;
	context_mode?: Channel['contextMode'];
	memory_scope?: Channel['memoryScope'];
	continue_from_channel_id?: string;
	updated_at?: string;
};

function mapChannel(channel: GatewayChannel): Channel {
	return {
		id: channel.channel_id,
		title: channel.title,
		topic: channel.topic,
		contextMode: channel.context_mode || 'hybrid',
		memoryScope: channel.memory_scope || 'shared_user',
		continueFromChannelId: channel.continue_from_channel_id,
		updatedAt: channel.updated_at ? Date.parse(channel.updated_at) : Date.now(),
	};
}

export async function fetchChannels(): Promise<Channel[]> {
	await assertGatewayCompatibility(baseUrl);
	const response = await fetch(`${baseUrl}/v1/channels`, { cache: 'no-store' });
	if (!response.ok) throw new Error(`Channel list failed: ${response.status}`);
	const payload = (await response.json()) as { channels?: GatewayChannel[] };
	return (payload.channels || []).map(mapChannel);
}

export async function createChannel(title: string, continueFromChannelId?: string): Promise<Channel> {
	await assertGatewayCompatibility(baseUrl);
	const response = await fetch(`${baseUrl}/v1/channels`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			title,
			context_mode: 'hybrid',
			memory_scope: 'shared_user',
			continue_from_channel_id: continueFromChannelId || '',
		}),
	});
	const payload = (await response.json()) as { channel_id?: string; error?: string };
	if (!response.ok || !payload.channel_id) {
		throw new Error(payload.error || `Channel creation failed: ${response.status}`);
	}
	const channels = await fetchChannels();
	const created = channels.find((channel) => channel.id === payload.channel_id);
	if (!created) throw new Error('Created channel was not returned by the gateway');
	return created;
}

export async function fetchChannelMessages(channelId: string): Promise<ChatMessage[]> {
	await assertGatewayCompatibility(baseUrl);
	const response = await fetch(`${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/messages`, { cache: 'no-store' });
	if (!response.ok) throw new Error(`Channel history failed: ${response.status}`);
	const payload = (await response.json()) as { messages?: ChatMessage[] };
	return payload.messages || [];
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

			// Realtime is primary; polling remains a compatibility fallback.
			const eventCursor = typeof data.event_cursor === 'string' ? data.event_cursor : null;
			const streamedResponse = await streamChannelEvents(channelId, eventCursor);
			if (streamedResponse) return streamedResponse;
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
