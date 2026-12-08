export const CORE_VERSION_RANGE = '>=0.3.0 <0.5.0';
export const SUPPORTED_CHANNEL_API = 'v1';
export const SUPPORTED_AUTH_API = 'v1';

export type GatewayRelease = {
  schema_version?: string;
  component?: string;
  version?: string;
  commit?: string;
  apis?: Record<string, string>;
};

function supportsCoreVersion(version: string): boolean {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(version);
  if (!match) return false;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  return major === 0 && (minor === 3 || minor === 4);
}

export async function assertGatewayCompatibility(
  baseUrl: string, request: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<GatewayRelease> {
  const response = await request(`${baseUrl}/version`, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) {
    throw new Error(`Gateway release metadata failed with ${response.status}`);
  }
  const release = (await response.json()) as GatewayRelease;
  if (
    release.schema_version !== 'bunker.release/v1' ||
    release.component !== 'bunker-core' ||
    release.apis?.channels !== SUPPORTED_CHANNEL_API ||
    release.apis?.auth !== SUPPORTED_AUTH_API ||
    !supportsCoreVersion(release.version || '')
  ) {
    throw new Error(
      `Unsupported gateway ${release.version || 'unknown'}; mobile requires core ${CORE_VERSION_RANGE} with channel/auth API v1`,
    );
  }
  return release;
}

export async function probeGateway(
  baseUrl: string, request: (url: string, init: RequestInit) => Promise<Response> = fetch,
): Promise<GatewayRelease> {
  const release = await assertGatewayCompatibility(baseUrl, request);
  const check = (path: string) => request(`${baseUrl}${path}`, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(3000),
  });
  const live = await check('/health/live');
  if (live.status === 404 || live.status === 405) {
    const legacy = await check('/health');
    if (legacy.ok && (await legacy.json())?.gateway === 'ONLINE') return release;
  } else if (live.ok) {
    const body = await live.json();
    if (body?.status === 'live' && body?.gateway === 'ONLINE') return release;
  }
  throw new Error('Узел отвечает, но шлюз Bunker AI ещё не запущен.');
}
