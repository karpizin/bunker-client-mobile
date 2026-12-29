import assert from 'node:assert/strict';
import test from 'node:test';
import { inviteCode, inviteText, parseInvite, refusalText } from '../src/services/auth-contract.ts';

const answer = { invite_code: '7KQ2-M9XT-4RBW', role: 'user', expires_at: '2027-01-02T10:00:00.123456789Z' };

test('accepts a dictated code in any spelling', () => {
  for (const typed of ['7KQ2-M9XT-4RBW', ' 7kq2-m9xt-4rbw ', '7kq2m9xt4rbw', '7kq2 m9xt 4rbw']) {
    assert.equal(inviteCode(typed), '7KQ2-M9XT-4RBW');
  }
  // Older nodes issue codes that contain the separator itself.
  assert.equal(inviteCode('a-c_-EFGH-JK-M'), 'A-C_-EFGH-JK-M');
});

test('reads an invitation for an ordinary user only', () => {
  const invite = parseInvite(answer);
  assert.equal(invite.code, answer.invite_code);
  assert.equal(invite.expiresAt.getUTCDate(), 2);
  for (const other of [null, {}, { ...answer, role: 'admin' }, { ...answer, invite_code: '' }, { ...answer, expires_at: 'soon' }]) {
    assert.throws(() => parseInvite(other));
  }
});

test('the message explains what to do and reveals no address', () => {
  const text = inviteText(parseInvite(answer), 'Bunker 7F3A');
  assert.match(text, /Bunker 7F3A/);
  assert.match(text, /7KQ2-M9XT-4RBW/);
  assert.doesNotMatch(text, /https?:|\d+\.\d+\.\d+\.\d+/);
});

test('explains refusals in words', () => {
  assert.match(refusalText({ error: 'invite_required', message: 'x' }, 403), /Код приглашения/);
  assert.equal(refusalText({ error: 'new_reason', message: 'Later' }, 400), 'Later');
  assert.equal(refusalText({ error: { code: 'x' } }, 502), 'Узел отказал (HTTP 502).');
  assert.equal(refusalText(null, 500), 'Узел отказал (HTTP 500).');
  assert.equal(refusalText({ error: 'constructor' }, 400), 'Узел отказал (HTTP 400).');
});
