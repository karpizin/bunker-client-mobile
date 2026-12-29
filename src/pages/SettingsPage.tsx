import { useState, useEffect } from 'react';
import type { AppSettings } from '../types';
import { DEFAULT_SETTINGS } from '../types';
import { loadSettings, saveSettings } from '../services/storage';
import InviteCard from './InviteCard';
import { version } from '../../package.json';

interface SettingsPageProps {
  onSettingsChange: (settings: AppSettings) => void;
  onChangeGateway: () => void;
  /** Name of the node for its administrator; null for everybody else. */
  inviteTo: string | null;
}

export default function SettingsPage({ onSettingsChange, onChangeGateway, inviteTo }: SettingsPageProps) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  function update(patch: Partial<AppSettings>) {
    setSettings((prev) => ({ ...prev, ...patch }));
    setSaved(false);
  }

  async function handleSave() {
    await saveSettings(settings);
    onSettingsChange(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="status-page scrollable">
      <div className="header-bar">
        <span className="header-title">⚙ НАСТРОЙКИ</span>
      </div>

      {/* Server connection */}
      <div className="glass-card" style={{ marginBottom: 12 }}>
        <div className="status-label" style={{ marginBottom: 12, fontSize: 12, letterSpacing: '0.06em' }}>
          ПОДКЛЮЧЕНИЕ К СЕРВЕРУ
        </div>

        <button type="button" className="btn btn-ghost" onClick={onChangeGateway}>Другой адрес узла</button>
      </div>

      {inviteTo !== null && <InviteCard node={inviteTo} />}

      {/* Voice & Language */}
      <div className="glass-card" style={{ marginBottom: 12 }}>
        <div className="status-label" style={{ marginBottom: 8, fontSize: 12, letterSpacing: '0.06em' }}>
          ГОЛОС И ЯЗЫК
        </div>

        <div className="toggle-row">
          <div>
            <div className="toggle-label">Голосовой ответ</div>
            <div className="toggle-sublabel">Автоматически озвучивать ответы ИИ</div>
          </div>
          <button
            className={`toggle-switch ${settings.voiceOutputEnabled ? 'on' : ''}`}
            onClick={() => update({ voiceOutputEnabled: !settings.voiceOutputEnabled })}
          >
            <span className="toggle-knob" />
          </button>
        </div>

        <div className="toggle-row">
          <div>
            <div className="toggle-label">Язык интерфейса</div>
            <div className="toggle-sublabel">{settings.language === 'ru' ? 'Русский' : 'English'}</div>
          </div>
          <button
            className="btn btn-ghost"
            onClick={() => update({ language: settings.language === 'ru' ? 'en' : 'ru' })}
            style={{ fontSize: 12, padding: '6px 12px' }}
          >
            {settings.language === 'ru' ? 'EN' : 'RU'}
          </button>
        </div>
      </div>

      {/* Save button */}
      <button
        className="btn btn-primary"
        style={{ width: '100%' }}
        onClick={() => void handleSave()}
      >
        {saved ? '✓ Сохранено' : 'Сохранить настройки'}
      </button>

      {/* About */}
      <div style={{ textAlign: 'center', marginTop: 24, color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>
        BunkerAI Mobile v{version}<br />
        Offline Fortress Mode
      </div>
    </div>
  );
}
