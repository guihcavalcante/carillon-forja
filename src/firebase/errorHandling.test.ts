import test from 'node:test';
import assert from 'node:assert/strict';
import { FIREBASE_AUTH_SETTINGS_URL, parseFirebaseError } from './errorHandling';

test('parseFirebaseError identifies auth/unauthorized-domain with GitHub Pages hostname and Console URL', () => {
  const err = Object.assign(
    new Error('Firebase: Error (auth/unauthorized-domain).'),
    { code: 'auth/unauthorized-domain' }
  );
  const parsed = parseFirebaseError(err, 'meu-usuario.github.io');

  assert.equal(parsed.isUnauthorizedDomain, true);
  assert.equal(parsed.code, 'auth/unauthorized-domain');
  assert.equal(parsed.currentHostname, 'meu-usuario.github.io');
  assert.ok(parsed.message.includes('meu-usuario.github.io'));
  assert.ok(parsed.consoleAuthSettingsUrl.includes('/authentication/settings'));
  assert.equal(parsed.consoleAuthSettingsUrl, FIREBASE_AUTH_SETTINGS_URL);
});

test('parseFirebaseError preserves popup-blocked, popup-closed, and unknown auth codes cleanly', () => {
  const blocked = parseFirebaseError({ code: 'auth/popup-blocked', message: 'Popup blocked' });
  assert.equal(blocked.isUnauthorizedDomain, false);
  assert.equal(blocked.code, 'auth/popup-blocked');
  assert.ok(blocked.message.includes('pop-up'));

  const closed = parseFirebaseError(new Error('Firebase: Error (auth/popup-closed-by-user).'));
  assert.equal(closed.code, 'auth/popup-closed-by-user');
  assert.ok(closed.message.includes('cancelado'));

  const unknown = parseFirebaseError({ code: 'auth/internal-error', message: 'Internal' });
  assert.equal(unknown.code, 'auth/internal-error');
  assert.ok(unknown.message.includes('auth/internal-error'));
});
