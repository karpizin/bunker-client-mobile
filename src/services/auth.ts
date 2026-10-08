import { Capacitor } from '@capacitor/core';
import { KeychainAccess, SecureStorage } from '@aparajita/capacitor-secure-storage';

import { getGatewayBase, setAuthToken } from './api';

const TOKEN_KEY = 'session_token';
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

export async function loadSessionToken(): Promise<string> {
  if (!Capacitor.isNativePlatform()) return sessionStorage.getItem(TOKEN_KEY) || '';
  await prepareStorage();
  const value = await SecureStorage.get(TOKEN_KEY, false);
  return typeof value === 'string' ? value : '';
}

export async function saveSessionToken(token: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    await prepareStorage();
    await SecureStorage.set(TOKEN_KEY, token, false);
  }
  setAuthToken(token);
}

export async function clearSessionToken(): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    sessionStorage.removeItem(TOKEN_KEY);
  } else {
    await prepareStorage();
    await SecureStorage.remove(TOKEN_KEY);
  }
  setAuthToken('');
}

export async function fetchAuthBootstrap(): Promise<{ bootstrap_required: boolean; invite_required: boolean }> {
  const response = await fetch(`${getGatewayBase()}/v1/auth/bootstrap`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Auth bootstrap failed: ${response.status}`);
  return response.json();
}

export async function fetchCurrentUser(token: string): Promise<AuthUser | null> {
  if (!token) return null;
  const response = await fetch(`${getGatewayBase()}/v1/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!response.ok) return null;
  const payload = (await response.json()) as { user?: AuthUser };
  return payload.user || null;
}

export async function login(username: string, password: string): Promise<SessionGrant> {
  return createSession('/v1/auth/login', { username, password });
}

export async function register(username: string, password: string, displayName: string, inviteCode: string): Promise<SessionGrant> {
  return createSession('/v1/auth/register', {
    username,
    password,
    display_name: displayName,
    invite_code: inviteCode,
  });
}

async function createSession(path: string, body: Record<string, string>): Promise<SessionGrant> {
  const response = await fetch(`${getGatewayBase()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, client_type: 'mobile', device_name: `${Capacitor.getPlatform()} mobile` }),
  });
  const payload = (await response.json()) as SessionGrant & { message?: string; error?: string };
  if (!response.ok || !payload.token) throw new Error(payload.message || payload.error || 'Authentication failed');
  await saveSessionToken(payload.token);
  return payload;
}

export async function logout(): Promise<void> {
  const token = await loadSessionToken();
  if (token) {
    await fetch(`${getGatewayBase()}/v1/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => null);
  }
  await clearSessionToken();
}
