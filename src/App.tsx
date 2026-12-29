import { useState, useEffect, useCallback, useRef } from 'react';
import type { ConnectionStatus, AppSettings, Channel, ChatMessage } from './types';
import { DEFAULT_SETTINGS } from './types';
import { loadSettings, saveSettings } from './services/storage';
import { gatewayOrigin } from './services/gateway-origin';
import { probeGateway } from './services/compatibility';
import { fetchGatewayMetadata } from './services/gateway-metadata';
import { readMarker, searchNodes } from './services/node-finder';
import { assertSameNode, nodeTitle, type FoundNode } from './services/node-marker';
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
  const [nodes, setNodes] = useState<FoundNode[] | null>(null);
  const [searching, setSearching] = useState(false);
  const attempt = useRef(0);

  const connectToServer = useCallback(
    async (address: string, options: { knownNode?: string; persist?: AppSettings } = {}): Promise<boolean> => {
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
        const marker = await readMarker(origin);
        assertSameNode(options.knownNode ?? '', marker);
        await probeGateway(origin, fetchGatewayMetadata);
        const policy = await fetchAuthBootstrap(origin);
        const token = await loadSessionToken(origin);
        const currentUser = await fetchCurrentUser(origin, token);
        if (!active()) return false;
        if (!currentUser && token) await clearSessionToken(origin);
        if (!active()) return false;
        setGatewayBase(origin);
        if (currentUser) setAuthToken(token);
        setServerHost(origin);
        setBootstrap(policy);
        if (options.persist) {
          const next = { ...options.persist, serverHost: origin, nodeId: marker?.id ?? '' };
          setSettings(next);
          void saveSettings(next).catch(() => {});
        }
        if (!currentUser) {
          setConnectionStatus('connected');
          return true;
        }
        try {
          const workspace = await fetchChannelWorkspace();
          if (!active()) return false;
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
        return true;
      } catch (error) {
        if (active()) {
          setConnectionStatus('offline');
          setConnectionError(error instanceof TypeError
            ? 'Не удалось связаться с узлом. Проверьте адрес и Wi-Fi.'
            : error instanceof Error ? error.message : 'Не удалось подключиться к узлу.');
        }
        return false;
      }
    },
    []
  );

  /** Looks around the network; a single node, or the known one, is opened at once. */
  const search = useCallback(async (current: AppSettings) => {
    setSearching(true);
    try {
      const found = await searchNodes();
      setNodes(found);
      const known = found.find((node) => node.id === current.nodeId);
      const only = current.nodeId ? known : found.length === 1 ? found[0] : undefined;
      if (only) await connectToServer(only.origin, { knownNode: only.id, persist: current });
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : 'Поиск не удался. Введите адрес узла.');
    } finally {
      setSearching(false);
    }
  }, [connectToServer]);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const loaded = await loadSettings();
      if (cancelled) return;
      setSettings(loaded);
      if (loaded.serverHost && await connectToServer(gatewayOrigin(loaded.serverHost), { knownNode: loaded.nodeId })) return;
      if (cancelled) return;
      // No saved address, or the node has moved to another one.
      setConnectionStatus('offline');
      await search(loaded);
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
  }, [connectToServer, search]);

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
        connecting={connectionStatus === 'searching'} searching={searching} nodes={nodes} error={connectionError}
        onConnect={(address) => void connectToServer(address, { persist: settings })}
        onSearch={() => { setConnectionError(''); void search(settings); }} />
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
          <SettingsPage onSettingsChange={handleSettingsChange} onChangeGateway={handleChangeGateway}
            inviteTo={authUser.role === 'admin' ? nodeTitle(settings.nodeId) : null} />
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
