import { useState, type FormEvent } from 'react';

import type { AuthBootstrap } from '../services/auth-contract';
import { login, register } from '../services/auth';

export default function AuthPage({
  origin,
  bootstrap,
  onAuthenticated,
  onChangeGateway,
}: {
  origin: string;
  bootstrap: AuthBootstrap;
  onAuthenticated: () => void;
  onChangeGateway: () => void;
}) {
  const { bootstrapRequired, bootstrapTokenRequired, inviteRequired, registrationOpen } = bootstrap;
  const [mode, setMode] = useState<'login' | 'register'>(bootstrapRequired ? 'register' : 'login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const registering = mode === 'register';
  const codeLabel = bootstrapRequired
    ? (bootstrapTokenRequired ? 'Установочный код с Mac / сервера' : '')
    : (inviteRequired || !registrationOpen ? 'Код приглашения' : '');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (registering) await register(username, password, displayName, bootstrap, code);
      else await login(username, password);
      setCode('');
      onAuthenticated();
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Не удалось войти');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mobile-auth">
      <form className="glass-card mobile-auth-card" onSubmit={submit}>
        <div className="mobile-auth-mark">B</div>
        <div className="status-label">PRIVATE AI WORKSPACE</div>
        <p>{origin}</p>
        <h1>{registering ? (bootstrapRequired ? 'Создание владельца' : 'Регистрация') : 'Вход в Bunker AI'}</h1>
        <p>
          {bootstrapRequired
            ? 'Первая учётная запись получит права администратора и существующую локальную историю.'
            : 'Войдите, чтобы открыть только ваши каналы, память и голосовые сессии.'}
        </p>
        <input className="input" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Логин" autoComplete="username" required />
        {registering && <input className="input" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Имя" autoComplete="name" />}
        <input className="input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Пароль, минимум 10 символов" minLength={10} autoComplete={registering ? 'new-password' : 'current-password'} required />
        {registering && codeLabel && <input className="input" aria-label={codeLabel} type={bootstrapRequired ? 'password' : 'text'} autoCapitalize={bootstrapRequired ? 'none' : 'characters'} autoCorrect="off" spellCheck={false} value={code} onChange={(event) => setCode(event.target.value)} placeholder={codeLabel} autoComplete="off" required />}
        {error && <div className="mobile-auth-error" role="alert">{error}</div>}
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Проверяем…' : registering ? 'Создать аккаунт' : 'Войти'}</button>
        {!bootstrapRequired && <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => { setCode(''); setMode(registering ? 'login' : 'register'); }}>{registering ? 'У меня есть аккаунт' : registrationOpen ? 'Зарегистрироваться' : 'У меня есть приглашение'}</button>}
        <button className="btn btn-ghost" type="button" disabled={busy} onClick={onChangeGateway}>Другой адрес узла</button>
      </form>
    </main>
  );
}
