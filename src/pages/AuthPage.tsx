import { useState, type FormEvent } from 'react';

import type { AuthUser } from '../services/auth';
import { login, register } from '../services/auth';

export default function AuthPage({
  bootstrapRequired,
  onAuthenticated,
}: {
  bootstrapRequired: boolean;
  onAuthenticated: (user: AuthUser) => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>(bootstrapRequired ? 'register' : 'login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const registering = mode === 'register';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const grant = registering
        ? await register(username, password, displayName, inviteCode)
        : await login(username, password);
      onAuthenticated(grant.user);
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
        <h1>{registering ? (bootstrapRequired ? 'Создание владельца' : 'Регистрация') : 'Вход в Bunker AI'}</h1>
        <p>
          {bootstrapRequired
            ? 'Первая учётная запись получит права администратора и существующую локальную историю.'
            : 'Войдите, чтобы открыть только ваши каналы, память и голосовые сессии.'}
        </p>
        <input className="input" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Логин" autoComplete="username" required />
        {registering && <input className="input" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Имя" autoComplete="name" />}
        <input className="input" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Пароль, минимум 10 символов" minLength={10} autoComplete={registering ? 'new-password' : 'current-password'} required />
        {registering && !bootstrapRequired && <input className="input" value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} placeholder="Код приглашения" required />}
        {error && <div className="mobile-auth-error">{error}</div>}
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Проверяем…' : registering ? 'Создать аккаунт' : 'Войти'}</button>
        {!bootstrapRequired && <button className="btn btn-ghost" type="button" onClick={() => setMode(registering ? 'login' : 'register')}>{registering ? 'У меня есть аккаунт' : 'У меня есть приглашение'}</button>}
      </form>
    </main>
  );
}
