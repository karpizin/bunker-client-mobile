import assert from 'node:assert/strict';
import test from 'node:test';
import { assertSameNode, distinctNodes, parseMarker } from '../src/services/node-marker.ts';

const id = '7f3a00112233aabb';

test('recognises a node by its marker and nothing else', () => {
  assert.deepEqual(parseMarker({ schema: 'bunker.node/v1', id, title: 'Bunker 7F3A' }), { id, title: 'Bunker 7F3A' });
  assert.equal(parseMarker({ schema: 'bunker.node/v1', id })?.title, 'Bunker 7F3A');
  for (const other of [null, 'ok', {}, { schema: 'printer/v1', id }, { schema: 'bunker.node/v1', id: 'x' }]) {
    assert.equal(parseMarker(other), null);
  }
});

test('lists a node once even when it has two addresses', () => {
  const nodes = distinctNodes([
    { id, title: 'Bunker 7F3A', origin: 'http://192.168.1.5:8787' },
    { id, title: 'Bunker 7F3A', origin: 'http://192.168.1.6:8787' },
    { id: '0000000000000001', title: 'Bunker 0000', origin: 'http://192.168.1.7:8787' },
  ]);
  assert.deepEqual(nodes.map((node) => node.origin), ['http://192.168.1.7:8787', 'http://192.168.1.5:8787']);
});

test('stops when another node answers at the saved address', () => {
  assert.doesNotThrow(() => assertSameNode('', null));
  assert.doesNotThrow(() => assertSameNode(id, { id }));
  assert.throws(() => assertSameNode(id, { id: '0000000000000001' }), /другой узел/);
  assert.throws(() => assertSameNode(id, null), /другой узел/);
});
