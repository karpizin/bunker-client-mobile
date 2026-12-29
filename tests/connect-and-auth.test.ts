import assert from 'node:assert/strict';
import test from 'node:test';
import { gatewayOrigin } from '../src/services/gateway-origin.ts';
import { authBootstrap, registrationCredential } from '../src/services/auth-contract.ts';

test('completes a typed address with HTTP and the node port', () => {
  assert.equal(gatewayOrigin(' bunker.local '), 'http://bunker.local:8787');
  assert.equal(gatewayOrigin('192.168.8.10'), 'http://192.168.8.10:8787');
  assert.equal(gatewayOrigin('10.0.0.5:9000'), 'http://10.0.0.5:9000');
  assert.equal(gatewayOrigin('http://172.16.4.1:8080/'), 'http://172.16.4.1:8080');
  assert.equal(gatewayOrigin('https://172.16.4.1:8443/'), 'https://172.16.4.1:8443');
  assert.equal(gatewayOrigin('http://127.0.0.1:4173'), 'http://127.0.0.1:4173');
});

test('refuses HTTP outside the local network and addresses with embedded credentials', () => {
  for (const address of [
    'example.com', '8.8.8.8', 'http://172.32.0.1', 'http://192.169.1.1', 'http://localhost.example.com',
    'http://a.b.local.example.com', 'http://134744072', 'ftp://bunker.local', 'http://[fe80::1]',
    'https://user:pass@bunker.local', 'https://bunker.local/api', 'https://bunker.local/?token=x',
  ]) {
    assert.throws(() => gatewayOrigin(address), address);
  }
});

test('sends a one-time bootstrap token only to a server that requires it', () => {
  const protectedBootstrap = authBootstrap({ bootstrap_required: true, bootstrap_token_required: true });
  assert.throws(() => registrationCredential(protectedBootstrap, ''), /установочный код/);
  assert.deepEqual(registrationCredential(protectedBootstrap, ' fixture-token '), { bootstrap_token: 'fixture-token' });
  assert.deepEqual(registrationCredential(authBootstrap({ bootstrap_required: true }), ''), {});
});

test('keeps ordinary registration and invites separate from first-owner setup', () => {
  const closed = authBootstrap({ bootstrap_required: false, invite_required: true });
  assert.throws(() => registrationCredential(closed, ''), /код приглашения/);
  assert.deepEqual(registrationCredential(closed, ' 7kq2-m9xt-4rbw '), { invite_code: '7KQ2-M9XT-4RBW' });
  const open = authBootstrap({ bootstrap_required: false, registration_open: true });
  assert.deepEqual(registrationCredential(open, ''), {});
  assert.throws(() => authBootstrap({ bootstrap_required: 'true' }), /неизвестный формат/);
});
