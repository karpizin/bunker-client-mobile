// A stand-in for a node: just enough for the app to find it and offer sign-in.
// Used by scripts/android-smoke.sh; prints every request it answers.
import { createServer } from 'node:http';

const answers = {
  '/.well-known/bunker': { schema: 'bunker.node/v1', id: '7f3a00112233aabb', title: 'Bunker 7F3A' },
  '/version': { schema_version: 'bunker.release/v1', component: 'bunker-core', version: '0.5.7', apis: { auth: 'v1', channels: 'v1' } },
  '/health/live': { status: 'live', gateway: 'ONLINE' },
  '/v1/auth/bootstrap': { bootstrap_required: false, bootstrap_token_required: false, registration_open: false, invite_required: true },
};

createServer((request, response) => {
  const origin = request.headers.origin ?? '-';
  console.log(`${request.method} ${request.url} origin=${origin}`);
  // Gateway allows exactly the origins the app has.
  if (origin === 'https://localhost') response.setHeader('Access-Control-Allow-Origin', origin);
  response.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  const body = answers[request.url];
  response.writeHead(request.method === 'OPTIONS' ? 204 : body ? 200 : 404, { 'Content-Type': 'application/json' });
  response.end(request.method === 'OPTIONS' ? undefined : JSON.stringify(body ?? {}));
}).listen(8787, '0.0.0.0', () => console.log('listening'));
