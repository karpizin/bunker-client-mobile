// BunkerAI Mobile — local settings persistence via Capacitor Preferences
import { Preferences } from '@capacitor/preferences';
import type { AppSettings, Channel, ChatMessage } from '../types';
import { DEFAULT_SETTINGS } from '../types';

const SETTINGS_KEY = 'bunkerai_settings';
const CHANNELS_KEY = 'bunkerai_channels';
const ACTIVE_CHANNEL_KEY = 'bunkerai_active_channel';
const CHANNEL_MESSAGES_KEY = 'bunkerai_channel_messages';

export async function loadSettings(): Promise<AppSettings> {
  try {
    const { value } = await Preferences.get({ key: SETTINGS_KEY });
    if (value) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(value) };
    }
  } catch {
    // Fallback to defaults
  }
  return { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await Preferences.set({
    key: SETTINGS_KEY,
    value: JSON.stringify(settings),
  });
}

export async function loadChannels(): Promise<Channel[]> {
  try {
    const { value } = await Preferences.get({ key: CHANNELS_KEY });
    if (value) {
      const parsed = JSON.parse(value) as Channel[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to default channel list.
  }
  return [
    { id: 'general', title: 'General', updatedAt: Date.now() },
  ];
}

export async function saveChannels(channels: Channel[]): Promise<void> {
  await Preferences.set({
    key: CHANNELS_KEY,
    value: JSON.stringify(channels),
  });
}

export async function loadActiveChannelId(): Promise<string> {
  const { value } = await Preferences.get({ key: ACTIVE_CHANNEL_KEY });
  return value || 'general';
}

export async function saveActiveChannelId(channelId: string): Promise<void> {
  await Preferences.set({
    key: ACTIVE_CHANNEL_KEY,
    value: channelId,
  });
}

export async function loadChannelMessages(): Promise<Record<string, ChatMessage[]>> {
  try {
    const { value } = await Preferences.get({ key: CHANNEL_MESSAGES_KEY });
    if (value) {
      const parsed = JSON.parse(value) as Record<string, ChatMessage[]>;
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {
    // Ignore parse errors and return empty map.
  }
  return {};
}

export async function saveChannelMessages(messagesByChannel: Record<string, ChatMessage[]>): Promise<void> {
  await Preferences.set({
    key: CHANNEL_MESSAGES_KEY,
    value: JSON.stringify(messagesByChannel),
  });
}
