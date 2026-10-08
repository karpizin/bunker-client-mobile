import { useState, useEffect, useCallback } from 'react';
import type { SystemStatus, ConnectionStatus } from '../types';
import { fetchStatus } from '../services/api';
import '../styles/status.css';

const INITIAL_STATUS: SystemStatus = {
  gateway: 'OFFLINE',
  qdrant: 'OFFLINE',
  ollama: 'DEGRADED',
  defaultModel: '—',
  modelAvailable: false,
  modelCount: 0,
};

interface StatusPageProps {
  connectionStatus: ConnectionStatus;
}

function toneOf(online: boolean, isModel?: boolean): 'good' | 'warn' | 'bad' {
  if (isModel) return online ? 'good' : 'warn';
  return online ? 'good' : 'bad';
}

export default function StatusPage({ connectionStatus }: StatusPageProps) {
  const [status, setStatus] = useState<SystemStatus>(INITIAL_STATUS);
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
      setStatus((prev) => ({
        ...prev,
        gateway: 'OFFLINE',
        qdrant: 'OFFLINE',
        ollama: 'DEGRADED',
      }));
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

  return (
    <div className="status-page scrollable">
      <div className="header-bar">
        <span className="header-title">⚡ СИСТЕМНЫЙ МОНИТОРИНГ</span>
        <div className={`connection-badge ${connectionStatus}`}>
          <span className="connection-dot" />
          {connectionStatus === 'connected'
            ? 'online'
            : connectionStatus === 'searching'
              ? 'поиск...'
              : 'offline'}
        </div>
      </div>

      <div className="status-grid">
        <div className="glass-card status-card">
          <div className="status-label">Gateway</div>
          <div className={`status-value ${toneOf(status.gateway === 'ONLINE')}`}>
            <span className={`status-dot ${toneOf(status.gateway === 'ONLINE')}`} />
            {status.gateway}
          </div>
        </div>

        <div className="glass-card status-card">
          <div className="status-label">Qdrant</div>
          <div className={`status-value ${toneOf(status.qdrant === 'ONLINE')}`}>
            <span className={`status-dot ${toneOf(status.qdrant === 'ONLINE')}`} />
            {status.qdrant}
          </div>
        </div>

        <div className="glass-card status-card">
          <div className="status-label">Ollama</div>
          <div className={`status-value ${toneOf(status.ollama === 'READY')}`}>
            <span className={`status-dot ${toneOf(status.ollama === 'READY')}`} />
            {status.ollama}
          </div>
        </div>

        <div className="glass-card status-card">
          <div className="status-label">Модели</div>
          <div className={`status-value ${toneOf(status.modelCount > 0)}`}>
            {status.modelCount}
          </div>
        </div>
      </div>

      <div className="glass-card model-card">
        <div className="status-label">Активная модель</div>
        <div className="model-name">{status.defaultModel}</div>
        <div className="model-status">
          {status.modelAvailable ? '✓ Доступна' : '✗ Недоступна'}
        </div>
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
