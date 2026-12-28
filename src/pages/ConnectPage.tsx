import { useState, type FormEvent } from 'react';
import type { FoundNode } from '../services/node-marker';

export default function ConnectPage({ address, connecting, searching, nodes, error, onConnect, onSearch }: {
  address: string;
  connecting: boolean;
  searching: boolean;
  nodes: FoundNode[] | null;
  error: string;
  onConnect: (value: string) => void;
  onSearch: () => void;
}) {
  const [value, setValue] = useState(address);

  function submit(event: FormEvent) {
    event.preventDefault();
    onConnect(value);
  }

  const busy = connecting || searching;
  return (
    <main className="mobile-auth">
      <form className="glass-card mobile-auth-card" onSubmit={submit}>
        <div className="mobile-auth-mark">B</div>
        <div className="status-label">BUNKER AI</div>
        <h1>Подключение к узлу</h1>
        <p>Выберите в настройках телефона Wi-Fi узла или сеть, к которой он подключён.</p>
        {nodes?.map((node) => (
          <button key={node.id} type="button" className="btn btn-primary" disabled={busy}
            onClick={() => onConnect(node.origin)}>
            {node.title} · {new URL(node.origin).hostname}
          </button>
        ))}
        {nodes?.length === 0 && !searching && (
          <div role="status">В этой сети узел не найден.</div>
        )}
        <button type="button" className="btn btn-ghost" onClick={onSearch} disabled={busy}>
          {searching ? 'Ищем узел…' : 'Искать в сети'}
        </button>
        <input className="input" aria-label="Адрес узла" inputMode="url" type="text"
          autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Адрес, например 192.168.8.10"
          value={value} onChange={(event) => setValue(event.target.value)} required />
        {error && <div className="mobile-auth-error" role="alert">{error}</div>}
        <button className="btn btn-ghost" type="submit" disabled={busy}>
          {connecting ? 'Проверяем узел…' : 'Подключиться по адресу'}
        </button>
      </form>
    </main>
  );
}
