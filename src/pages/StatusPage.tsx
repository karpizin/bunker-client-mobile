import { useState, useEffect, useCallback } from 'react';
import type { SystemStatus, ConnectionStatus } from '../types';
import { fetchStatus } from '../services/api';
import '../styles/status.css';

interface StatusPageProps {
  connectionStatus: ConnectionStatus;
}

export default function StatusPage({ connectionStatus }: StatusPageProps) {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [lastRefresh, setLastRefresh] = useState<string>('—');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    if (connectionStatus !== 'connected') return;
    setIsRefreshing(true);
    try {
      const data = await fetchStatus();
      setStatus(data);
      setLastRefresh(new Date().toLocaleTimeString());
    } catch {
      setStatus(null);
    } finally {
      setIsRefreshing(false);
    }
  }, [connectionStatus]);

  useEffect(() => {
    const initialRefresh = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), 15000);
    return () => {
      clearTimeout(initialRefresh);
      clearInterval(timer);
    };
  }, [refresh]);

  const cards = [
    ['Gateway', status?.gateway],
    ['Готовность', status?.status],
    ['SQLite', status?.sqlite],
    ['Модель', status?.dependencies?.llm?.status],
    ['Qdrant', status?.dependencies?.qdrant?.status],
  ];

  return (
    <div className="status-page scrollable">
      <div className="header-bar">
        <span className="header-title">⚡ СИСТЕМНЫЙ МОНИТОРИНГ</span>
        <div className={`connection-badge ${connectionStatus}`}>
          <span className="connection-dot" />
          {status?.gateway === 'ONLINE'
            ? 'online'
            : connectionStatus === 'searching'
              ? 'поиск...'
              : 'offline'}
        </div>
      </div>

      <div className="status-grid">
        {cards.map(([label, value]) => (
          <div className="glass-card status-card" key={label}>
            <div className="status-label">{label}</div>
            <div className="status-value">{value ?? '—'}</div>
          </div>
        ))}
      </div>

      <div className="refresh-row">
        <span className="last-updated">Обновлено: {lastRefresh}</span>
        <button
          className="btn btn-ghost"
          onClick={() => void refresh()}
          disabled={isRefreshing || connectionStatus !== 'connected'}
        >
          {isRefreshing ? '⟳ ...' : '⟳ Обновить'}
        </button>
      </div>
    </div>
  );
}
