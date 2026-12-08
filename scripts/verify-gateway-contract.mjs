import assert from 'node:assert/strict';
import { probeGateway } from '../src/services/compatibility.ts';
import { authBootstrap, registrationCredential } from '../src/services/auth-contract.ts';

const baseUrl = (process.argv[2] || process.env.BUNKER_GATEWAY_URL || 'http://127.0.0.1:8080').replace(/\/$/, '');
let authToken = '';
const androidOrigin = 'https://localhost';

async function request(method, path, payload, expected) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    redirect: 'error',
    headers: {
      ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      Origin: androidOrigin,
    },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const ok = expected === undefined ? response.ok : response.status === expected;
  assert.equal(ok, true, `${method} ${path} returned HTTP ${response.status}`);
  assert.equal(response.headers.get('access-control-allow-origin'), androidOrigin);
  const text = await response.text();
  const body = text ? JSON.parse(text) : {};
  return body;
}

async function waitForGateway() {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      return await probeGateway(baseUrl);
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('gateway did not become live within 30 seconds');
}

const release = await waitForGateway();
const preflight = await fetch(`${baseUrl}/v1/channels`, {
  method: 'OPTIONS',
  headers: { Origin: androidOrigin, 'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'authorization,content-type' },
});
assert.equal(preflight.status, 204);
assert.equal(preflight.headers.get('access-control-allow-origin'), androidOrigin);
assert.match(preflight.headers.get('access-control-allow-headers') ?? '', /authorization/i);
await request('GET', '/v1/channels', undefined, 401);
const bootstrap = authBootstrap(await request('GET', '/v1/auth/bootstrap'));
assert.equal(bootstrap.bootstrapRequired, true);
const credentials = {
  username: 'mobile-contract',
  password: 'mobile contract password',
  client_type: 'mobile',
};
if (bootstrap.bootstrapTokenRequired) {
  const denied = await request('POST', '/v1/auth/register', credentials, 403);
  assert.equal(denied.error, 'bootstrap_token_required');
  assert.ok(process.env.MOBILE_CONTRACT_BOOTSTRAP_TOKEN, 'supply the isolated fixture bootstrap token');
}
const grant = await request('POST', '/v1/auth/register', {
  ...credentials,
  ...registrationCredential(bootstrap, process.env.MOBILE_CONTRACT_BOOTSTRAP_TOKEN ?? ''),
});
authToken = grant.token;
assert.equal(typeof authToken, 'string');
const me = await request('GET', '/v1/auth/me');
assert.equal(me.user.username, credentials.username);

const listed = await request('GET', '/v1/channels');
assert.equal(listed.channels.some((channel) => channel.channel_id === 'general'), true);
const created = await request('POST', '/v1/channels', { title: 'Mobile contract' });
const path = `/v1/channels/${encodeURIComponent(created.channel_id)}`;
await request('PUT', `${path}/active`);
const history = await request('GET', `${path}/messages`);
assert.equal(history.channel_id, created.channel_id);
assert.deepEqual(history.messages ?? [], []);
await request('PATCH', `/v1/channels/${encodeURIComponent(created.channel_id)}`, { title: 'Mobile verified' });
const renamed = await request('GET', '/v1/channels');
assert.equal(
  renamed.channels.some(
    (channel) => channel.channel_id === created.channel_id && channel.title === 'Mobile verified',
  ),
  true,
);
await request('DELETE', `/v1/channels/${encodeURIComponent(created.channel_id)}`);
await request('POST', '/v1/auth/logout');
await request('GET', '/v1/auth/me', undefined, 401);
authToken = '';
const login = await request('POST', '/v1/auth/login', credentials);
authToken = login.token;
assert.equal((await request('GET', '/v1/auth/me')).user.user_id, me.user.user_id);
await request('POST', '/v1/auth/logout');
console.log(`bunker-client-mobile contract verified against core ${release.version} (${release.commit ?? 'unknown commit'})`);
