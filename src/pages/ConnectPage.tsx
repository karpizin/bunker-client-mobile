import { useState, type FormEvent } from 'react';

export default function ConnectPage({ address, connecting, error, onConnect }: {
  address: string;
  connecting: boolean;
  error: string;
  onConnect: (value: string) => void;
}) {
  const [value, setValue] = useState(address);

  function submit(event: FormEvent) {
    event.preventDefault();
    onConnect(value);
  }

  return (
    <main className="mobile-auth">
      <form className="glass-card mobile-auth-card" onSubmit={submit}>
        <div className="mobile-auth-mark">B</div>
        <div className="status-label">BUNKER AI</div>
        <h1>Подключение к узлу</h1>
        <p>Подключитесь к той же сети Wi-Fi, что и сервер, и введите его HTTPS-адрес.</p>
        <input className="input" aria-label="Адрес узла" inputMode="url" type="text"
          autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="https://bunker.local"
          value={value} onChange={(event) => setValue(event.target.value)} required />
        {error && <div className="mobile-auth-error" role="alert">{error}</div>}
        <button className="btn btn-primary" type="submit" disabled={connecting}>
          {connecting ? 'Проверяем узел…' : 'Подключиться'}
        </button>
      </form>
    </main>
  );
}
