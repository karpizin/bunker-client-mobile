import { useState, useEffect, useCallback } from 'react';
import type { ConnectionStatus, AppSettings, Channel, ChatMessage } from './types';
import { DEFAULT_SETTINGS } from './types';
import {
  loadSettings,
  loadChannels,
  saveChannels,
  loadActiveChannelId,
  saveActiveChannelId,
  loadChannelMessages,
  saveChannelMessages,
} from './services/storage';
import { discoverServer } from './services/discovery';
import { setGatewayBase, checkHealth } from './services/api';
import { setVoiceEndpoints } from './services/voice';
import ChatPage from './pages/ChatPage';
import StatusPage from './pages/StatusPage';
import SettingsPage from './pages/SettingsPage';
import './styles/global.css';

type Page = 'chat' | 'status' | 'settings';

export default function App() {
  const [page, setPage] = useState<Page>('chat');
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('searching');
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [serverHost, setServerHost] = useState('');
  const [channels, setChannels] = useState<Channel[]>(() => [
    { id: 'general', title: 'General', updatedAt: Date.now() },
  ]);
  const [activeChannelId, setActiveChannelId] = useState('general');
  const [messagesByChannel, setMessagesByChannel] = useState<Record<string, ChatMessage[]>>({});

  const connectToServer = useCallback(
    async (host: string, s: AppSettings) => {
      setGatewayBase(host, s.gatewayPort);
      setVoiceEndpoints(host, s.whisperPort, s.piperPort);

      const alive = await checkHealth();
      if (alive) {
        setConnectionStatus('connected');
        setServerHost(host);
      } else {
        setConnectionStatus('offline');
      }
    },
    []
  );

  // On startup: load settings, then discover or connect
  useEffect(() => {
    let cancelled = false;

    async function init() {
      const [loaded, loadedChannels, loadedActiveChannel, loadedMessages] = await Promise.all([
        loadSettings(),
        loadChannels(),
        loadActiveChannelId(),
        loadChannelMessages(),
      ]);
      if (cancelled) return;
      setSettings(loaded);
      setChannels(loadedChannels);
      const activeExists = loadedChannels.some((c) => c.id === loadedActiveChannel);
      setActiveChannelId(activeExists ? loadedActiveChannel : loadedChannels[0].id);
      setMessagesByChannel(loadedMessages);

      // If user set a manual host, try that first
      if (loaded.serverHost) {
        setConnectionStatus('searching');
        await connectToServer(loaded.serverHost, loaded);
        return;
      }

      // Otherwise, run auto-discovery
      setConnectionStatus('searching');
      const found = await discoverServer(loaded.gatewayPort);
      if (cancelled) return;

      if (found) {
        await connectToServer(found, loaded);
      } else {
        setConnectionStatus('offline');
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [connectToServer]);

  // Reconnect loop when offline
  useEffect(() => {
    if (connectionStatus !== 'offline' || !serverHost) return;

    const timer = setInterval(async () => {
      const alive = await checkHealth();
      if (alive) setConnectionStatus('connected');
    }, 10000);

    return () => clearInterval(timer);
  }, [connectionStatus, serverHost]);

  function handleSettingsChange(newSettings: AppSettings) {
    setSettings(newSettings);
    if (newSettings.serverHost) {
      setConnectionStatus('searching');
      void connectToServer(newSettings.serverHost, newSettings);
    }
  }

  function handleSwitchChannel(channelId: string) {
    setActiveChannelId(channelId);
    void saveActiveChannelId(channelId);
  }

  function handleCreateChannel(title: string) {
    const id = `ch-${Date.now()}`;
    const channel: Channel = { id, title, updatedAt: Date.now() };
    const next = [...channels, channel];
    setChannels(next);
    setActiveChannelId(id);
    void Promise.all([saveChannels(next), saveActiveChannelId(id)]);
  }

  function handleChannelMessagesChange(channelId: string, messages: ChatMessage[]) {
    const next = { ...messagesByChannel, [channelId]: messages };
    setMessagesByChannel(next);
    void saveChannelMessages(next);
  }

  return (
    <div className="app-shell">
      {/* Header */}
      <header className="header-bar">
        <span className="header-title">BUNKER AI</span>
        <div className={`connection-badge ${connectionStatus}`}>
          <span className="connection-dot" />
          {connectionStatus === 'connected'
            ? serverHost
            : connectionStatus === 'searching'
              ? 'поиск...'
              : 'не подключен'}
        </div>
      </header>

      {/* Page content */}
      <div className="app-content">
        {page === 'chat' && (
          <ChatPage
            connectionStatus={connectionStatus}
            voiceEnabled={settings.voiceOutputEnabled}
            channels={channels}
            activeChannelId={activeChannelId}
            messagesByChannel={messagesByChannel}
            onSwitchChannel={handleSwitchChannel}
            onCreateChannel={handleCreateChannel}
            onChannelMessagesChange={handleChannelMessagesChange}
          />
        )}
        {page === 'status' && (
          <StatusPage connectionStatus={connectionStatus} />
        )}
        {page === 'settings' && (
          <SettingsPage onSettingsChange={handleSettingsChange} />
        )}
      </div>

      {/* Bottom navigation */}
      <nav className="bottom-nav">
        <button
          className={`nav-item ${page === 'chat' ? 'active' : ''}`}
          onClick={() => setPage('chat')}
        >
          <span className="nav-icon">💬</span>
          Чат
        </button>
        <button
          className={`nav-item ${page === 'status' ? 'active' : ''}`}
          onClick={() => setPage('status')}
        >
          <span className="nav-icon">📊</span>
          Статус
        </button>
        <button
          className={`nav-item ${page === 'settings' ? 'active' : ''}`}
          onClick={() => setPage('settings')}
        >
          <span className="nav-icon">⚙️</span>
          Настройки
        </button>
      </nav>
    </div>
  );
}
