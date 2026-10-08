export const MINIMUM_CORE_VERSION = '0.3.0';
export const SUPPORTED_CHANNEL_API = 'v1';
export const SUPPORTED_AUTH_API = 'v1';

type GatewayRelease = {
  schema_version?: string;
  component?: string;
  version?: string;
  apis?: Record<string, string>;
};

let cachedRelease: { baseUrl: string; checkedAt: number } | null = null;

function supportsCoreVersion(version: string): boolean {
  if (version === 'dev') return true;
  const match = /^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(version);
  if (!match) return false;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  return major === 0 && minor === 3;
}

export async function assertGatewayCompatibility(baseUrl: string): Promise<void> {
  if (cachedRelease?.baseUrl === baseUrl && Date.now() - cachedRelease.checkedAt < 60_000) {
    return;
  }

  const response = await fetch(`${baseUrl}/version`, {
    cache: 'no-store',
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
      `Unsupported gateway ${release.version || 'unknown'}; mobile requires core >=${MINIMUM_CORE_VERSION} <0.4.0 with channel/auth API v1`,
    );
  }
  cachedRelease = { baseUrl, checkedAt: Date.now() };
}
