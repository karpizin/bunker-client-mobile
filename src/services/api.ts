// BunkerAI Mobile — Gateway API service
import type { Channel, ChatMessage, SystemStatus } from '../types';
import { assertGatewayCompatibility } from './compatibility';

let baseUrl = '';
let authToken = '';

export function setGatewayBase(host: string, port: number) {
  baseUrl = `http://${host}:${port}`;
}

export function getGatewayBase(): string {
  return baseUrl;
}

export function setAuthToken(token: string) {
  authToken = token;
}

export function authenticatedHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`);
  return headers;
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
	const controller = new AbortController();
	void (async () => {
		let cursor = '';
		while (!controller.signal.aborted) {
			try {
				const qp = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
				const response = await fetch(`${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/stream${qp}`, {
					headers: authenticatedHeaders({ Accept: 'text/event-stream' }),
					signal: controller.signal,
					cache: 'no-store',
				});
				if (!response.ok || !response.body) throw new Error(`Channel stream failed: ${response.status}`);
				await consumeSSE(response.body, (data, id) => {
					if (id) cursor = id;
					const event = JSON.parse(data) as OpenClawEvent;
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
				}, controller.signal);
			} catch {
				if (!controller.signal.aborted) await new Promise((resolve) => setTimeout(resolve, 800));
			}
		}
	})();
	return () => controller.abort();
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
		headers: authenticatedHeaders(),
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
	return new Promise((resolve) => {
		const qp = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
		const controller = new AbortController();
		const timeout = window.setTimeout(() => controller.abort(), 120000);
		const finish = (value: string | null) => {
			window.clearTimeout(timeout);
			controller.abort();
			resolve(value);
		};
		void fetch(`${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/stream${qp}`, {
			headers: authenticatedHeaders({ Accept: 'text/event-stream' }),
			signal: controller.signal,
			cache: 'no-store',
		}).then(async (response) => {
			if (!response.ok || !response.body) return finish(null);
			await consumeSSE(response.body, (data) => {
				const event = JSON.parse(data) as OpenClawEvent;
				if (event.type === 'assistant_message' && event.text?.trim()) {
					finish(event.text);
				} else if (event.type === 'system_error') {
					finish(null);
				}
			}, controller.signal);
		}).catch(() => finish(null));
	});
}

async function consumeSSE(body: ReadableStream<Uint8Array>, onEvent: (data: string, id: string) => void, signal: AbortSignal) {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	try {
		while (!signal.aborted) {
			const { value, done } = await reader.read();
			if (done) return;
			buffer += decoder.decode(value, { stream: true }).replaceAll('\r\n', '\n');
			let boundary = buffer.indexOf('\n\n');
			while (boundary >= 0) {
				const frame = buffer.slice(0, boundary);
				buffer = buffer.slice(boundary + 2);
				const lines = frame.split('\n');
				const data = lines.filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart()).join('\n');
				const id = lines.find((line) => line.startsWith('id:'))?.slice(3).trim() || '';
				if (data) onEvent(data, id);
				boundary = buffer.indexOf('\n\n');
			}
		}
	} finally {
		await reader.cancel().catch(() => undefined);
	}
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
	return (await fetchChannelWorkspace()).channels;
}

export async function fetchChannelWorkspace(): Promise<{ channels: Channel[]; activeChannelId: string }> {
	await assertGatewayCompatibility(baseUrl);
	const response = await fetch(`${baseUrl}/v1/channels`, { headers: authenticatedHeaders(), cache: 'no-store' });
	if (!response.ok) throw new Error(`Channel list failed: ${response.status}`);
	const payload = (await response.json()) as { channels?: GatewayChannel[]; active_channel_id?: string };
	return {
		channels: (payload.channels || []).map(mapChannel),
		activeChannelId: payload.active_channel_id || '',
	};
}

export async function activateChannel(channelId: string): Promise<void> {
	await assertGatewayCompatibility(baseUrl);
	const response = await fetch(`${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/active`, {
		method: 'PUT',
		headers: authenticatedHeaders(),
	});
	if (!response.ok) throw new Error(`Channel activation failed: ${response.status}`);
}

export async function createChannel(title: string, continueFromChannelId?: string): Promise<Channel> {
	await assertGatewayCompatibility(baseUrl);
	const response = await fetch(`${baseUrl}/v1/channels`, {
		method: 'POST',
		headers: authenticatedHeaders({ 'Content-Type': 'application/json' }),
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
	const workspace = await fetchChannelWorkspace();
	const created = workspace.channels.find((channel) => channel.id === payload.channel_id);
	if (!created) throw new Error('Created channel was not returned by the gateway');
	return created;
}

export async function fetchChannelMessages(channelId: string): Promise<ChatMessage[]> {
	await assertGatewayCompatibility(baseUrl);
	const response = await fetch(`${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/messages`, { headers: authenticatedHeaders(), cache: 'no-store' });
	if (!response.ok) throw new Error(`Channel history failed: ${response.status}`);
	const payload = (await response.json()) as { messages?: ChatMessage[] };
	return payload.messages || [];
}

export async function fetchStatus(): Promise<SystemStatus> {
  const res = await fetch(`${baseUrl}/api/status`, { headers: authenticatedHeaders(), cache: 'no-store' });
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
      headers: authenticatedHeaders({ 'Content-Type': 'application/json' }),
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
    headers: authenticatedHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ message }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Chat failed: ${res.status}`);
  return data.response || 'Пустой ответ от gateway.';
}
