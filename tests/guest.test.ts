import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guestLinksReady, guestToken, isGuestToken, verifyGuestToken } from '../lib/gallery/guest.ts';

/** Run with these environment values, then put the old ones back. */
function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
  const old = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  const set = (v: Record<string, string | undefined>) => {
    for (const [k, x] of Object.entries(v)) {
      if (x === undefined) delete process.env[k];
      else process.env[k] = x;
    }
  };
  set(vars);
  try {
    fn();
  } finally {
    set(old);
  }
}

test('guest token: derived, stable, 192 bits, URL-safe; changes with album, version and secret', () => {
  withEnv({ GUEST_LINK_SECRET: 'secret-one-for-tests' }, () => {
    const t = guestToken('album1', 1)!;
    assert.match(t, /^[A-Za-z0-9_-]{32}$/);
    assert.equal(Buffer.from(t, 'base64url').length * 8, 192);
    assert.equal(guestToken('album1', 1), t, 'same every time (can be copied again)');
    assert.notEqual(guestToken('album1', 2), t, 'reset (new version) changes it');
    assert.notEqual(guestToken('album2', 1), t, 'each album has its own');
    assert.ok(verifyGuestToken('album1', 1, t));
    assert.equal(verifyGuestToken('album1', 2, t), false, 'old token rejected after reset');
    assert.equal(verifyGuestToken('album2', 1, t), false, 'wrong album rejected');
    for (const bad of ['', 'short', t + 'x', t.slice(0, 31) + '!', null, 42]) {
      assert.equal(isGuestToken(bad), false, String(bad));
      assert.equal(verifyGuestToken('album1', 1, bad), false);
    }
    withEnv({ GUEST_LINK_SECRET: 'secret-two-for-tests' }, () => {
      assert.notEqual(guestToken('album1', 1), t, 'changing the secret changes every link');
      assert.equal(verifyGuestToken('album1', 1, t), false);
    });
  });
});

test('missing GUEST_LINK_SECRET: dev fallback in development, guest links off in production', () => {
  withEnv({ GUEST_LINK_SECRET: undefined, NODE_ENV: 'development' }, () => {
    assert.equal(guestLinksReady(), true);
    assert.match(guestToken('album1', 1)!, /^[A-Za-z0-9_-]{32}$/);
  });
  let devToken = '';
  withEnv({ GUEST_LINK_SECRET: undefined, NODE_ENV: 'development' }, () => (devToken = guestToken('album1', 1)!));
  withEnv({ GUEST_LINK_SECRET: undefined, NODE_ENV: 'production' }, () => {
    assert.equal(guestLinksReady(), false);
    assert.equal(guestToken('album1', 1), null, 'no link can be made');
    assert.equal(verifyGuestToken('album1', 1, devToken), false, 'and no link opens (not even the dev one)');
  });
  withEnv({ GUEST_LINK_SECRET: 'a-real-secret-for-tests', NODE_ENV: 'production' }, () => {
    assert.equal(guestLinksReady(), true);
    assert.notEqual(guestToken('album1', 1), devToken, 'the dev value is not used when a secret is set');
  });
});
