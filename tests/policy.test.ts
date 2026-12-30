import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, afterSignIn, canSeePhoto, defaultDownloadsUntil, downloadLevel, downloadsOpen, isDate, today, visibleSets } from '../lib/gallery/policy.ts';

// 2026-12-30 23:30 in Melbourne (AEDT, UTC+11) is 12:30 UTC.
const lateOn30th = new Date('2026-12-30T12:30:00Z');
const earlyOn31st = new Date('2026-12-30T13:30:00Z'); // 00:30 on the 31st in Melbourne

test('dates are Melbourne dates', () => {
  assert.equal(today(lateOn30th), '2026-12-30');
  assert.equal(today(earlyOn31st), '2026-12-31');
  assert.equal(addDays('2026-12-30', 90), '2027-03-30');
  assert.equal(addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(defaultDownloadsUntil(lateOn30th), '2027-03-30');
});

test('valid dates only', () => {
  assert.ok(isDate('2027-02-28'));
  for (const bad of ['2027-02-29', '2027-13-01', '27-01-01', '2027-1-1', '', null, 20270101]) assert.equal(isDate(bad), false, String(bad));
});

test('download window: open through the last day (Melbourne), closed after', () => {
  assert.equal(downloadsOpen('2026-12-30', lateOn30th), true);
  assert.equal(downloadsOpen('2026-12-30', earlyOn31st), false);
});

test('who can download what', () => {
  const open = '2026-12-31';
  const ended = '2026-12-29';
  const guest = (permission: 'view' | 'web' | 'full') => ({ kind: 'guest' as const, permission, sets: [] });
  assert.equal(downloadLevel({ kind: 'admin' }, ended, lateOn30th), 'full', 'admins always');
  assert.equal(downloadLevel({ kind: 'client' }, open, lateOn30th), 'full');
  assert.equal(downloadLevel({ kind: 'client' }, ended, lateOn30th), 'none');
  assert.equal(downloadLevel(guest('view'), open, lateOn30th), 'none');
  assert.equal(downloadLevel(guest('web'), open, lateOn30th), 'web');
  assert.equal(downloadLevel(guest('full'), open, lateOn30th), 'full');
  assert.equal(downloadLevel(guest('full'), ended, lateOn30th), 'none', 'guests respect the window too');
  assert.equal(downloadLevel(guest('web'), ended, lateOn30th), 'none');
});

test('guests see only their sets; empty list = all', () => {
  const sets = ['Ceremony', 'Portraits', 'Reception'];
  const some = { kind: 'guest' as const, permission: 'view' as const, sets: ['Reception', 'Ceremony'] };
  assert.deepEqual(visibleSets(some, sets), ['Ceremony', 'Reception'], 'album order');
  assert.deepEqual(visibleSets({ ...some, sets: [] }, sets), sets);
  assert.deepEqual(visibleSets({ kind: 'client' }, sets), sets);
  assert.equal(canSeePhoto(some, { set: 'Portraits' }), false);
  assert.equal(canSeePhoto(some, { set: 'Ceremony' }), true);
  assert.equal(canSeePhoto({ kind: 'admin' }, { set: 'Portraits' }), true);
});

test('after sign-in: admins to /admin, a one-gallery client straight to it, others to the list', () => {
  assert.equal(afterSignIn(true, []), '/admin');
  assert.equal(afterSignIn(true, ['a', 'b']), '/admin');
  assert.equal(afterSignIn(false, ['mia-jonah']), '/gallery/mia-jonah');
  assert.equal(afterSignIn(false, []), null);
  assert.equal(afterSignIn(false, ['a', 'b']), null);
});
