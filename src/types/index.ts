// BunkerAI Mobile — shared types

export type ConnectionStatus = 'connected' | 'searching' | 'offline';

export interface ServerConfig {
  host: string;
  gatewayPort: number;
  whisperPort: number;
  piperPort: number;
}

export interface SystemStatus {
  gateway?: string;
  status?: string;
  sqlite?: string;
  runtime_profile?: string;
  dependencies?: Record<string, { status: string; required: boolean }>;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'agent' | 'system';
  text: string;
  timestamp: number;
}

export interface Channel {
	id: string;
	title: string;
	topic?: string;
	contextMode?: 'hybrid' | 'isolated';
	memoryScope?: 'shared_user' | 'channel_local' | 'read_shared_write_local';
	continueFromChannelId?: string;
	updatedAt: number;
}

export type VoiceState = 'idle' | 'listening' | 'transcribing' | 'thinking' | 'speaking';

export interface AppSettings {
  serverHost: string;
  /** Id of the node behind serverHost; empty for addresses saved by older versions. */
  nodeId: string;
  gatewayPort: number;
  whisperPort: number;
  piperPort: number;
  voiceOutputEnabled: boolean;
  language: 'ru' | 'en';
}

export const DEFAULT_SETTINGS: AppSettings = {
  serverHost: '',
  nodeId: '',
  gatewayPort: 8080,
  whisperPort: 8082,
  piperPort: 8083,
  voiceOutputEnabled: true,
  language: 'ru',
};
