import assert from 'node:assert/strict';
import test from 'node:test';

import { assertGatewayCompatibility } from '../src/services/compatibility.ts';

function release(version = '0.3.6', apis = { channels: 'v1', auth: 'v1' }) {
  return new Response(JSON.stringify({
    schema_version: 'bunker.release/v1',
    component: 'bunker-core',
    version,
    apis,
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

test('accepts a compatible core and caches the result per gateway', async (t) => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return release();
  });

  const baseUrl = 'http://compatible.test';
  await assertGatewayCompatibility(baseUrl);
  await assertGatewayCompatibility(baseUrl);

  assert.equal(calls, 1);
});

test('rejects an incompatible core version', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => release('0.4.0'));

  await assert.rejects(
    assertGatewayCompatibility('http://future-core.test'),
    /Unsupported gateway 0\.4\.0/,
  );
});

test('rejects a gateway with an incompatible API contract', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => release('0.3.6', { channels: 'v2', auth: 'v1' }));

  await assert.rejects(
    assertGatewayCompatibility('http://wrong-api.test'),
    /mobile requires core/,
  );
});
