import { Capacitor } from '@capacitor/core';
import { KeychainAccess, SecureStorage } from '@aparajita/capacitor-secure-storage';

import { authenticatedHeaders, getGatewayBase, setAuthToken } from './api';
import { authBootstrap, parseInvite, refusalText, registrationCredential, type AuthBootstrap, type Invite } from './auth-contract';

const TOKEN_KEY = 'gateway_session_v1';
let storageReady: Promise<void> | null = null;

export type AuthUser = {
  user_id: string;
  username: string;
  display_name: string;
  role: 'admin' | 'user';
};

type SessionGrant = { token: string; expires_at: string; user: AuthUser };

async function prepareStorage() {
  if (!storageReady) {
    storageReady = (async () => {
      await SecureStorage.setKeyPrefix('bunker_identity_');
      if (Capacitor.getPlatform() === 'ios') {
        await SecureStorage.setDefaultKeychainAccess(KeychainAccess.whenUnlockedThisDeviceOnly);
      }
    })();
  }
  return storageReady;
}

export async function loadSessionToken(origin: string): Promise<string> {
  let raw: unknown;
  if (!Capacitor.isNativePlatform()) {
    raw = sessionStorage.getItem(TOKEN_KEY);
  } else {
    await prepareStorage();
    raw = await SecureStorage.get(TOKEN_KEY, false);
  }
  if (typeof raw !== 'string') return '';
  try {
    const session = JSON.parse(raw);
    return session?.origin === origin && typeof session.token === 'string' ? session.token : '';
  } catch {
    return '';
  }
}

async function saveSessionToken(origin: string, token: string): Promise<void> {
  const record = JSON.stringify({ origin, token });
  if (!Capacitor.isNativePlatform()) {
    sessionStorage.setItem(TOKEN_KEY, record);
  } else {
    await prepareStorage();
    await SecureStorage.set(TOKEN_KEY, record, false);
  }
  if (getGatewayBase() === origin) setAuthToken(token);
}

export async function clearSessionToken(origin: string): Promise<void> {
  if (!await loadSessionToken(origin)) return;
  if (!Capacitor.isNativePlatform()) {
    sessionStorage.removeItem(TOKEN_KEY);
  } else {
    await prepareStorage();
    await SecureStorage.remove(TOKEN_KEY);
  }
  if (getGatewayBase() === origin) setAuthToken('');
}

export async function fetchAuthBootstrap(origin: string): Promise<AuthBootstrap> {
  const response = await fetch(`${origin}/v1/auth/bootstrap`, {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Не удалось получить настройки входа (HTTP ${response.status}).`);
  return authBootstrap(await response.json());
}

export async function fetchCurrentUser(origin: string, token: string): Promise<AuthUser | null> {
  if (!token) return null;
  const response = await fetch(`${origin}/v1/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`Не удалось проверить сессию (HTTP ${response.status}).`);
  const payload = (await response.json()) as { user?: AuthUser };
  return payload.user || null;
}

export async function login(username: string, password: string): Promise<SessionGrant> {
  return createSession('/v1/auth/login', { username, password });
}

export async function register(
  username: string, password: string, displayName: string, bootstrap: AuthBootstrap, code: string,
): Promise<SessionGrant> {
  return createSession('/v1/auth/register', {
    username,
    password,
    display_name: displayName,
    ...registrationCredential(bootstrap, code),
  });
}

async function createSession(path: string, body: Record<string, string>): Promise<SessionGrant> {
  const origin = getGatewayBase();
  const response = await fetch(`${origin}${path}`, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, client_type: 'mobile', device_name: `${Capacitor.getPlatform()} mobile` }),
  });
  const payload = await response.json().catch(() => null) as SessionGrant | null;
  if (!response.ok || !payload?.token) throw new Error(refusalText(payload, response.status));
  if (getGatewayBase() !== origin) throw new Error('Адрес узла изменился. Войдите заново.');
  await saveSessionToken(origin, payload.token);
  return payload;
}

/** A one-time code for one ordinary user; the node allows this to its administrator. */
export async function createInvite(): Promise<Invite> {
  const response = await fetch(`${getGatewayBase()}/v1/auth/invites`, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: authenticatedHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ role: 'user' }),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) throw new Error(refusalText(payload, response.status));
  return parseInvite(payload);
}

export async function logout(): Promise<void> {
  const origin = getGatewayBase();
  const token = await loadSessionToken(origin);
  if (token) {
    await fetch(`${origin}/v1/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    }).catch(() => null);
  }
  await clearSessionToken(origin);
}
