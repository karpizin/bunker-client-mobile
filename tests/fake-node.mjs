// A stand-in for a node: enough for the app to find it, sign in and invite.
// Used by scripts/android-smoke.sh; prints every request it answers.
import { createServer } from 'node:http';

const answers = {
  '/.well-known/bunker': { schema: 'bunker.node/v1', id: '7f3a00112233aabb', title: 'Bunker 7F3A' },
  '/version': { schema_version: 'bunker.release/v1', component: 'bunker-core', version: '0.5.7', apis: { auth: 'v1', channels: 'v1' } },
  '/health/live': { status: 'live', gateway: 'ONLINE' },
  '/v1/auth/bootstrap': { bootstrap_required: false, bootstrap_token_required: false, registration_open: false, invite_required: true },
  '/v1/channels': { channels: [{ id: 'general', title: 'General', updated_at: '2027-01-01T00:00:00Z' }], active_channel_id: 'general' },
};
const owner = { user_id: 'usr_1', username: 'owner', display_name: 'Owner', role: 'admin' };

function answerSession(request) {
  if (request.method === 'POST' && request.url === '/v1/auth/login') {
    return { token: 'smoke-session', expires_at: '2030-01-01T00:00:00Z', user: owner };
  }
  if (request.headers.authorization !== 'Bearer smoke-session') return undefined;
  if (request.url === '/v1/auth/me') return { user: owner };
  if (request.method === 'POST' && request.url === '/v1/auth/invites') {
    return { invite_code: '7KQ2-M9XT-4RBW', role: 'user', expires_at: '2030-01-02T10:00:00Z' };
  }
  return undefined;
}

createServer((request, response) => {
  const origin = request.headers.origin ?? '-';
  console.log(`${request.method} ${request.url} origin=${origin}`);
  // Gateway allows exactly the origins the app has.
  if (origin === 'https://localhost') response.setHeader('Access-Control-Allow-Origin', origin);
  response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  response.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS');
  const body = answerSession(request) ?? answers[request.url];
  response.writeHead(request.method === 'OPTIONS' ? 204 : body ? 200 : 404, { 'Content-Type': 'application/json' });
  response.end(request.method === 'OPTIONS' ? undefined : JSON.stringify(body ?? {}));
}).listen(8787, '0.0.0.0', () => console.log('listening'));
