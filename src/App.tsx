import { useState, useEffect, useCallback } from 'react';
import type { ConnectionStatus, AppSettings, Channel, ChatMessage } from './types';
import { DEFAULT_SETTINGS } from './types';
import { loadSettings } from './services/storage';
import { discoverServer } from './services/discovery';
import {
  setGatewayBase,
  activateChannel,
  checkHealth,
  createChannel,
  fetchChannelMessages,
  fetchChannelWorkspace,
  setAuthToken,
} from './services/api';
import { setVoiceEndpoints } from './services/voice';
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
  const [authReady, setAuthReady] = useState(false);
  const [bootstrapRequired, setBootstrapRequired] = useState(false);

  const connectToServer = useCallback(
    async (host: string, s: AppSettings) => {
      setGatewayBase(host, s.gatewayPort);
      setVoiceEndpoints(host, s.gatewayPort);

      const alive = await checkHealth();
      if (alive) {
        setConnectionStatus('connected');
        setServerHost(host);
        let currentUser: AuthUser | null = null;
        try {
          const bootstrap = await fetchAuthBootstrap();
          setBootstrapRequired(bootstrap.bootstrap_required);
          const token = await loadSessionToken();
          setAuthToken(token);
          currentUser = await fetchCurrentUser(token);
          if (!currentUser && token) await clearSessionToken();
        } catch {
          // The stored token is missing, expired or no longer valid.
        }
        if (!currentUser) {
          setAuthUser(null);
          setAuthReady(true);
          return;
        }
        try {
          const workspace = await fetchChannelWorkspace();
          const remoteChannels = workspace.channels;
          if (remoteChannels.length > 0) {
            setChannels(remoteChannels);
            const histories = await Promise.all(
              remoteChannels.map(async (channel) => [channel.id, await fetchChannelMessages(channel.id)] as const)
            );
            const remoteMessages = Object.fromEntries(histories);
            setMessagesByChannel(remoteMessages);
            const activeChannelId = remoteChannels.some((channel) => channel.id === workspace.activeChannelId)
              ? workspace.activeChannelId
              : remoteChannels[0].id;
            setActiveChannelId(activeChannelId);
          }
        } catch {
          setChannels([]);
          setMessagesByChannel({});
          setActiveChannelId('');
        } finally {
          setAuthUser(currentUser);
          setAuthReady(true);
        }
      } else {
        setConnectionStatus('offline');
        setAuthReady(true);
      }
    },
    []
  );

  // On startup: load settings, then discover or connect
  useEffect(() => {
    let cancelled = false;

    async function init() {
      const loaded = await loadSettings();
      if (cancelled) return;
      setSettings(loaded);
      setAuthToken(await loadSessionToken());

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

  async function handleAuthenticated() {
    setAuthReady(false);
    await connectToServer(serverHost, settings);
  }

  async function handleLogout() {
    await logout();
    setAuthUser(null);
    setChannels([{ id: 'general', title: 'General', updatedAt: Date.now() }]);
    setMessagesByChannel({});
  }

  async function handleSwitchChannel(channelId: string) {
    setActiveChannelId(channelId);
    if (connectionStatus === 'connected') {
      try {
        await activateChannel(channelId);
        const messages = await fetchChannelMessages(channelId);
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
    const channel = await createChannel(title, continueFromChannelId);
    const workspace = await fetchChannelWorkspace();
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
    const messages = await fetchChannelMessages(channelId);
    setMessagesByChannel((current) => {
      const next = { ...current, [channelId]: messages };
      return next;
    });
  }, []);

  if (!authReady) {
    return (
      <main className="mobile-auth">
        <div className="glass-card mobile-auth-card">
          <div className="mobile-auth-mark">B</div>
          <div className="status-label">BUNKER IDENTITY</div>
          <h1>{connectionStatus === 'offline' ? 'Сервер недоступен' : 'Проверяем сессию'}</h1>
          <p>Чаты и голос откроются только после проверки пользователя на локальном узле.</p>
        </div>
      </main>
    );
  }

  if (!authUser) {
    return <AuthPage bootstrapRequired={bootstrapRequired} onAuthenticated={() => void handleAuthenticated()} />;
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
