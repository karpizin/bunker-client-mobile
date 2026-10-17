import assert from 'node:assert/strict';
import test from 'node:test';

import { firstAvailableHost } from '../src/services/discovery-strategy.ts';

function delayed<T>(value: T, delayMs: number): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), delayMs));
}

test('ignores fast failed probes and returns the first available host', async () => {
  const host = await firstAvailableHost([
    Promise.resolve(null),
    delayed('192.168.1.42', 10),
    delayed(null, 20),
  ], 100);

  assert.equal(host, '192.168.1.42');
});

test('returns null when every probe fails', async () => {
  const host = await firstAvailableHost([
    Promise.resolve(null),
    delayed(null, 5),
  ], 100);

  assert.equal(host, null);
});

test('respects the discovery deadline', async () => {
  const startedAt = Date.now();
  const host = await firstAvailableHost([
    delayed('192.168.1.99', 100),
  ], 10);

  assert.equal(host, null);
  assert.ok(Date.now() - startedAt < 80);
});
