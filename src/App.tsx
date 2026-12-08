import { useState, useEffect, useCallback, useRef } from 'react';
import type { ConnectionStatus, AppSettings, Channel, ChatMessage } from './types';
import { DEFAULT_SETTINGS } from './types';
import { loadSettings, saveSettings } from './services/storage';
import { gatewayOrigin } from './services/gateway-origin';
import { probeGateway } from './services/compatibility';
import { fetchGatewayMetadata } from './services/gateway-metadata';
import type { AuthBootstrap } from './services/auth-contract';
import {
  setGatewayBase,
  activateChannel,
  createChannel,
  fetchChannelMessages,
  fetchChannelWorkspace,
  setAuthToken,
} from './services/api';
import {
  clearSessionToken,
  fetchAuthBootstrap,
  fetchCurrentUser,
  loadSessionToken,
  logout,
  type AuthUser,
} from './services/auth';
import ChatPage from './pages/ChatPage';
import AuthPage from './pages/AuthPage';
import ConnectPage from './pages/ConnectPage';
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
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [bootstrap, setBootstrap] = useState<AuthBootstrap | null>(null);
  const [connectionError, setConnectionError] = useState('');
  const attempt = useRef(0);

  const connectToServer = useCallback(
    async (address: string, options: { quiet?: boolean; persist?: AppSettings } = {}) => {
      const id = ++attempt.current;
      const active = () => id === attempt.current;
      setConnectionStatus('searching');
      setConnectionError('');
      setBootstrap(null);
      setAuthUser(null);
      setChannels([]);
      setMessagesByChannel({});
      setActiveChannelId('');
      setGatewayBase('');
      try {
        const origin = gatewayOrigin(address);
        await probeGateway(origin, fetchGatewayMetadata);
        const policy = await fetchAuthBootstrap(origin);
        const token = await loadSessionToken(origin);
        const currentUser = await fetchCurrentUser(origin, token);
        if (!active()) return;
        if (!currentUser && token) await clearSessionToken(origin);
        if (!active()) return;
        setGatewayBase(origin);
        if (currentUser) setAuthToken(token);
        setServerHost(origin);
        setBootstrap(policy);
        if (options.persist) {
          const next = { ...options.persist, serverHost: origin };
          setSettings(next);
          void saveSettings(next).catch(() => {});
        }
        if (!currentUser) {
          setConnectionStatus('connected');
          return;
        }
        try {
          const workspace = await fetchChannelWorkspace();
          if (!active()) return;
          const selected = workspace.channels.find((channel) => channel.id === workspace.activeChannelId)
            ?? workspace.channels[0];
          setChannels(workspace.channels);
          setActiveChannelId(selected?.id ?? '');
          if (selected) {
            const messages = await fetchChannelMessages(selected.id);
            if (active()) setMessagesByChannel({ [selected.id]: messages });
          }
        } catch {
          // Never display a previous user's history after a failed load.
        } finally {
          if (active()) {
            setAuthUser(currentUser);
            setConnectionStatus('connected');
          }
        }
      } catch (error) {
        if (active()) {
          setConnectionStatus('offline');
          if (!options.quiet) {
            setConnectionError(error instanceof TypeError
              ? 'Не удалось связаться с узлом. Проверьте адрес, Wi-Fi и доверие к HTTPS-сертификату.'
              : error instanceof Error ? error.message : 'Не удалось подключиться к узлу.');
          }
        }
      }
    },
    []
  );

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const loaded = await loadSettings();
      if (cancelled) return;
      setSettings(loaded);
      if (loaded.serverHost) {
        const configured = gatewayOrigin(loaded.serverHost, loaded.gatewayPort);
        await connectToServer(configured);
      } else {
        await connectToServer('https://bunker.local', { quiet: true });
      }
    }

    void init().catch((error: unknown) => {
      if (!cancelled) {
        setConnectionStatus('offline');
        setConnectionError(error instanceof Error ? error.message : 'Проверьте адрес узла.');
      }
    });
    return () => {
      cancelled = true;
      attempt.current += 1;
    };
  }, [connectToServer]);

  function handleSettingsChange(newSettings: AppSettings) {
    setSettings(newSettings);
  }

  async function handleAuthenticated() {
    await connectToServer(serverHost);
  }

  function handleChangeGateway() {
    attempt.current += 1;
    setGatewayBase('');
    setAuthUser(null);
    setBootstrap(null);
    setConnectionStatus('offline');
  }

  async function handleLogout() {
    attempt.current += 1;
    await logout();
    setAuthUser(null);
    setChannels([]);
    setActiveChannelId('');
    setMessagesByChannel({});
  }

  async function handleSwitchChannel(channelId: string) {
    const id = attempt.current;
    setActiveChannelId(channelId);
    if (connectionStatus === 'connected') {
      try {
        await activateChannel(channelId);
        if (id !== attempt.current) return;
        const messages = await fetchChannelMessages(channelId);
        if (id !== attempt.current) return;
        setMessagesByChannel((current) => {
          const next = { ...current, [channelId]: messages };
          return next;
        });
      } catch {
        // Keep cached history if the server is temporarily unavailable.
      }
    }
  }

  async function handleCreateChannel(title: string, continueFromChannelId?: string) {
    const id = attempt.current;
    const channel = await createChannel(title, continueFromChannelId);
    if (id !== attempt.current) return;
    const workspace = await fetchChannelWorkspace();
    if (id !== attempt.current) return;
    setChannels(workspace.channels);
    setActiveChannelId(workspace.activeChannelId || channel.id);
    setMessagesByChannel((current) => ({ ...current, [channel.id]: [] }));
  }

  const handleAppendMessage = useCallback((channelId: string, message: ChatMessage) => {
    setMessagesByChannel((current) => {
      const existing = current[channelId] || [];
      if (existing.some((item) => item.id === message.id)) return current;
      const next = { ...current, [channelId]: [...existing, message] };
      return next;
    });
  }, []);

  const handleReloadChannel = useCallback(async (channelId: string) => {
    const id = attempt.current;
    const messages = await fetchChannelMessages(channelId);
    if (id !== attempt.current) return;
    setMessagesByChannel((current) => {
      const next = { ...current, [channelId]: messages };
      return next;
    });
  }, []);

  if (!bootstrap || connectionStatus !== 'connected') {
    return (
      <ConnectPage key={settings.serverHost} address={settings.serverHost}
        connecting={connectionStatus === 'searching'} error={connectionError}
        onConnect={(address) => void connectToServer(address, { persist: settings })} />
    );
  }

  if (!authUser) {
    return <AuthPage key={serverHost} origin={serverHost} bootstrap={bootstrap}
      onAuthenticated={() => void handleAuthenticated()} onChangeGateway={handleChangeGateway} />;
  }

  return (
    <div className="app-shell">
      {/* Header */}
      <header className="header-bar">
        <span className="header-title">BUNKER AI</span>
        {authUser && <button className="session-user" type="button" onClick={() => void handleLogout()}>{authUser.display_name || authUser.username} · выйти</button>}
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
            onAppendMessage={handleAppendMessage}
            onReloadChannel={handleReloadChannel}
          />
        )}
        {page === 'status' && (
          <StatusPage connectionStatus={connectionStatus} />
        )}
        {page === 'settings' && (
          <SettingsPage onSettingsChange={handleSettingsChange} onChangeGateway={handleChangeGateway} />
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
