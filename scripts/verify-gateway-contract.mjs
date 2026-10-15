import assert from 'node:assert/strict';

const baseUrl = (process.argv[2] || process.env.BUNKER_GATEWAY_URL || 'http://127.0.0.1:8080').replace(/\/$/, '');
let authToken = '';

async function request(method, path, payload) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
    },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const text = await response.text();
  const body = text ? JSON.parse(text) : {};
  assert.equal(response.ok, true, `${method} ${path} failed with ${response.status}: ${text}`);
  return body;
}

async function waitForGateway() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const health = await request('GET', '/health/live');
      if (health.status === 'live' && health.gateway === 'ONLINE') return;
    } catch {
      try {
        const legacyHealth = await request('GET', '/health');
        if (legacyHealth.gateway === 'ONLINE') return;
      } catch {
        // The container may still be starting, or this Core uses the other health contract.
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('gateway did not become live within 30 seconds');
}

await waitForGateway();
const release = await request('GET', '/version');
assert.equal(release.schema_version, 'bunker.release/v1');
assert.equal(release.component, 'bunker-core');
assert.equal(release.apis?.channels, 'v1');
assert.equal(release.apis?.auth, 'v1');

const bootstrap = await request('GET', '/v1/auth/bootstrap');
assert.equal(bootstrap.bootstrap_required, true);
const grant = await request('POST', '/v1/auth/register', {
  username: 'mobile-contract',
  password: 'mobile contract password',
  client_type: 'mobile',
});
authToken = grant.token;
assert.equal(typeof authToken, 'string');

const listed = await request('GET', '/v1/channels');
assert.equal(listed.channels.some((channel) => channel.channel_id === 'general'), true);
const created = await request('POST', '/v1/channels', { title: 'Mobile contract' });
await request('PATCH', `/v1/channels/${encodeURIComponent(created.channel_id)}`, { title: 'Mobile verified' });
const renamed = await request('GET', '/v1/channels');
assert.equal(
  renamed.channels.some(
    (channel) => channel.channel_id === created.channel_id && channel.title === 'Mobile verified',
  ),
  true,
);
await request('DELETE', `/v1/channels/${encodeURIComponent(created.channel_id)}`);
console.log(`bunker-client-mobile contract verified against core ${release.version}`);
