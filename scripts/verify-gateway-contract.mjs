import assert from 'node:assert/strict';

const baseUrl = (process.argv[2] || process.env.BUNKER_GATEWAY_URL || 'http://127.0.0.1:8080').replace(/\/$/, '');

async function request(method, path, payload) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: payload === undefined ? undefined : { 'Content-Type': 'application/json' },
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
      const health = await request('GET', '/health');
      if (health.gateway === 'ONLINE') return;
    } catch {
      // The container may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('gateway did not become ready within 30 seconds');
}

await waitForGateway();
const release = await request('GET', '/version');
assert.equal(release.schema_version, 'bunker.release/v1');
assert.equal(release.component, 'bunker-core');
assert.equal(release.apis?.channels, 'v1');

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
