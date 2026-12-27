import assert from 'node:assert/strict';
import test from 'node:test';

import { assertGatewayCompatibility, probeGateway } from '../src/services/compatibility.ts';

function release(version = '0.3.6', apis = { channels: 'v1', auth: 'v1' }) {
  return new Response(JSON.stringify({
    schema_version: 'bunker.release/v1',
    component: 'bunker-core',
    version,
    apis,
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

test('accepts the legacy Core and the 1.1, 1.2 and 1.3 Core metadata', async (t) => {
  let version = '0.3.2';
  t.mock.method(globalThis, 'fetch', async () => {
    return release(version);
  });

  const baseUrl = 'http://compatible.test';
  for (const candidate of ['0.3.2', '0.4.11', '0.4.12', '0.4.12-rc.1', '0.5.0', '0.5.4', '0.5.5-rc.1']) {
    version = candidate;
    assert.equal((await assertGatewayCompatibility(baseUrl)).version, candidate);
  }
});

test('rejects an incompatible core version', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => release('0.6.0'));

  await assert.rejects(
    assertGatewayCompatibility('http://future-core.test'),
    /Unsupported gateway 0\.6\.0/,
  );
});

test('rejects a gateway with an incompatible API contract', async (t) => {
  let apis = { channels: 'v2', auth: 'v1' };
  t.mock.method(globalThis, 'fetch', async () => release('0.4.12', apis));
  for (const candidate of [apis, { channels: 'v1', auth: 'v2' }]) {
    apis = candidate;
    await assert.rejects(assertGatewayCompatibility('https://wrong-api.test'), /mobile requires core/);
  }
});

test('connects to live Core without consulting model or dependency readiness', async () => {
  const routes: string[] = [];
  const gateway = await probeGateway('https://bunker.local', async (url, init) => {
    assert.equal(init.redirect, 'error');
    const path = new URL(url).pathname;
    routes.push(path);
    return path === '/version' ? release('0.4.12') : Response.json({ status: 'live', gateway: 'ONLINE' });
  });
  assert.equal(gateway.version, '0.4.12');
  assert.deepEqual(routes, ['/version', '/health/live']);
});

test('falls back only when the legacy Core lacks the new health endpoint', async () => {
  const routes: string[] = [];
  const request = async (url: string) => {
    const path = new URL(url).pathname;
    routes.push(path);
    if (path === '/version') return release('0.3.2');
    if (path === '/health/live') return new Response(null, { status: 404 });
    return Response.json({ gateway: 'ONLINE' });
  };
  assert.equal((await probeGateway('https://bunker.local', request)).version, '0.3.2');
  assert.deepEqual(routes, ['/version', '/health/live', '/health']);
});

test('does not treat a failed liveness check as a healthy connection', async () => {
  await assert.rejects(probeGateway('https://bunker.local', async (url) => {
    if (new URL(url).pathname === '/version') return release('0.4.12');
    assert.equal(new URL(url).pathname, '/health/live');
    return new Response(null, { status: 503 });
  }), /ещё не запущен/);
});
