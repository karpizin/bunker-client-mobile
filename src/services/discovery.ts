// BunkerAI Mobile — Server discovery service
// Attempts mDNS-style discovery first, then falls back to common local addresses.

import { assertGatewayCompatibility } from './compatibility';
import { firstAvailableHost } from './discovery-strategy';

const COMMON_HOSTS = [
  'bunker.local',
  '192.168.1.1',
  '192.168.0.1',
  '10.0.0.1',
];

/**
 * Probe a specific host to check if a BunkerAI gateway is running.
 */
async function probeHost(host: string, port: number): Promise<boolean> {
  try {
    const baseUrl = `http://${host}:${port}`;
    await assertGatewayCompatibility(baseUrl);
    const res = await fetch(`${baseUrl}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Scan the current network for a BunkerAI server.
 * Returns the first responding host, or null if none found.
 */
export async function discoverServer(port: number = 8080): Promise<string | null> {
  // 1. Try mDNS hostname first
  if (await probeHost('bunker.local', port)) {
    return 'bunker.local';
  }

  // 2. Try common gateway IPs
  const results = await Promise.allSettled(
    COMMON_HOSTS.map(async (host) => {
      const alive = await probeHost(host, port);
      return alive ? host : null;
    })
  );

  for (const result of results) {
    if (result.status === 'fulfilled' && result.value) {
      return result.value;
    }
  }

  // 3. Try subnet scan (192.168.x.x range) — limited to common subnets
  const subnet = await detectSubnet();
  if (subnet) {
    const scanPromises = [];
    for (let i = 1; i <= 254; i++) {
      const host = `${subnet}.${i}`;
      scanPromises.push(
        probeHost(host, port).then((ok) => (ok ? host : null))
      );
    }

    // A failed probe resolves to null, so wait for the first actual host rather
    // than letting the fastest failure terminate discovery.
    const found = await firstAvailableHost(scanPromises, 5000);

    if (found) return found;
  }

  return null;
}

/**
 * Quick subnet detection attempt.
 * On native Android (Capacitor) we could use a plugin; in web mode
 * we just try the common 192.168.1.x and 192.168.0.x subnets.
 */
async function detectSubnet(): Promise<string | null> {
  // Try the two most common home subnets
  for (const subnet of ['192.168.1', '192.168.0']) {
    const gatewayAlive = await probeHost(`${subnet}.1`, 80).catch(() => false);
    if (gatewayAlive) return subnet;
  }
  return '192.168.1'; // fallback default
}

/**
 * Verify connection to a known server
 */
export async function verifyConnection(host: string, port: number): Promise<boolean> {
  return probeHost(host, port);
}
