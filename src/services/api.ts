// BunkerAI Mobile — Gateway API service
import type { Channel, ChatMessage, SystemStatus } from '../types';
import { fetchGatewayMetadata } from './gateway-metadata';

let baseUrl = '';
let authToken = '';

export function setGatewayBase(origin: string) {
  if (baseUrl !== origin) authToken = '';
  baseUrl = origin;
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
	ts?: string;
}

export function subscribeChannelEvents(channelId: string, onMessage: (message: ChatMessage) => void): () => void {
	const controller = new AbortController();
	const path = `${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/stream`;
	const headers = authenticatedHeaders({ Accept: 'text/event-stream' });
	void (async () => {
		let cursor = '';
		while (!controller.signal.aborted) {
			try {
				const qp = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
				const response = await fetch(`${path}${qp}`, {
					headers,
					redirect: 'error',
					signal: controller.signal,
					cache: 'no-store',
				});
				if (response.status === 401 || response.status === 403) return;
				if (!response.ok || !response.body) throw new Error(`Channel stream failed: ${response.status}`);
				await consumeSSE(response.body, (data, id) => {
					if (id) cursor = id;
					const event = JSON.parse(data) as OpenClawEvent;
			if (controller.signal.aborted || !event.text?.trim()) return;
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

async function pollChannelEvents(path: string, headers: Headers, initialCursor: string | null): Promise<string | null> {
	let cursor = initialCursor;
	const deadline = Date.now() + 120000;

  while (Date.now() < deadline) {
    const qp = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
    const res = await fetch(`${path}/events${qp}`, {
      headers,
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return null;
    }

    const data = await res.json();
    const events = Array.isArray(data.events) ? (data.events as OpenClawEvent[]) : [];
    for (const event of events) {
      if (event.type === 'assistant_message' && event.text?.trim()) return event.text;
      if (event.type === 'system_error') throw new Error(event.text || 'Узел не смог обработать сообщение.');
    }

    cursor = typeof data.next_cursor === 'string' ? data.next_cursor : cursor;
    await new Promise((resolve) => setTimeout(resolve, 600));
  }

  return null;
}

function streamChannelEvents(path: string, headers: Headers, cursor: string | null): Promise<string | null> {
	return new Promise((resolve) => {
		const qp = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
		const controller = new AbortController();
		const finish = (value: string | null) => {
			window.clearTimeout(timeout);
			controller.abort();
			resolve(value);
		};
		const timeout = window.setTimeout(() => finish(null), 120000);
		const streamHeaders = new Headers(headers);
		streamHeaders.set('Accept', 'text/event-stream');
		void fetch(`${path}/stream${qp}`, {
			headers: streamHeaders,
			redirect: 'error',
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
			finish(null);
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
	const response = await fetch(`${baseUrl}/v1/channels`, {
		headers: authenticatedHeaders(), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
	});
	if (!response.ok) throw new Error(`Channel list failed: ${response.status}`);
	const payload = (await response.json()) as { channels?: GatewayChannel[]; active_channel_id?: string };
	return {
		channels: (payload.channels || []).map(mapChannel),
		activeChannelId: payload.active_channel_id || '',
	};
}

export async function activateChannel(channelId: string): Promise<void> {
	const response = await fetch(`${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/active`, {
		method: 'PUT',
		redirect: 'error',
		headers: authenticatedHeaders(),
	});
	if (!response.ok) throw new Error(`Channel activation failed: ${response.status}`);
}

export async function createChannel(title: string, continueFromChannelId?: string): Promise<Channel> {
	const response = await fetch(`${baseUrl}/v1/channels`, {
		method: 'POST',
		redirect: 'error',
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
	const response = await fetch(`${baseUrl}/v1/channels/${encodeURIComponent(channelId)}/messages`, {
		headers: authenticatedHeaders(), cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
	});
	if (!response.ok) throw new Error(`Channel history failed: ${response.status}`);
	const payload = (await response.json()) as { messages?: ChatMessage[] };
	return payload.messages || [];
}

export async function fetchStatus(): Promise<SystemStatus> {
  const origin = baseUrl;
  const options = { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(6000) } as const;
  let response = await fetchGatewayMetadata(`${origin}/health/ready`, options);
  if (response.status === 404 || response.status === 405) {
    response = await fetchGatewayMetadata(`${origin}/health`, options);
  }
  if (!response.ok && response.status !== 503) throw new Error(`Status failed: ${response.status}`);
  return await response.json() as SystemStatus;
}

export async function sendChat(message: string, channelId: string): Promise<string> {
  const path = `${baseUrl}/v1/channels/${encodeURIComponent(channelId)}`;
  const headers = authenticatedHeaders();
  const messageHeaders = new Headers(headers);
  messageHeaders.set('Content-Type', 'application/json');
  const res = await fetch(`${path}/messages`, {
    method: 'POST',
    redirect: 'error',
    headers: messageHeaders,
    body: JSON.stringify({ message_id: crypto.randomUUID(), role: 'user', text: message }),
  });
  if (!res.ok) throw new Error(`Сообщение не принято (HTTP ${res.status}).`);
  const data = await res.json();
  if (typeof data.assistant_message === 'string' && data.assistant_message.trim()) return data.assistant_message;
  if (typeof data.response === 'string' && data.response.trim()) return data.response;

  // A lost response must not cause a second submit through a different API.
  const cursor = typeof data.event_cursor === 'string' ? data.event_cursor : null;
  const answer = await streamChannelEvents(path, headers, cursor) ?? await pollChannelEvents(path, headers, cursor);
  if (!answer) throw new Error('Сообщение принято, но ответ пока не получен. Проверьте историю канала.');
  return answer;
}
