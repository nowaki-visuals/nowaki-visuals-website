// Run with: npm test   (Node's built-in test runner; Node 22.18+ runs TypeScript directly)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_FROM, DEFAULT_TO, formatDate, handleEnquiry } from '../lib/enquiry.ts';

type Sent = { url: string; init: RequestInit; payload: Record<string, any> };

/** A fake fetch that records the Resend call and answers with `status`. */
function fakeResend(status = 200) {
  const calls: Sent[] = [];
  const fn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init, payload: JSON.parse(String(init.body)) });
    return new Response(status === 200 ? '{"id":"x"}' : '{"message":"nope"}', { status });
  }) as unknown as typeof fetch;
  return { fn, calls };
}

const ENV = { RESEND_API_KEY: 're_test' };
const VALID = { name: 'Jane Client', email: 'jane@example.com', package: 'event-story', elapsed: 20000 };

// Quiet the expected console.error output from failure cases.
console.error = () => {};

test('valid enquiry is sent to Resend with the right fields', async () => {
  const r = fakeResend();
  const res = await handleEnquiry({ ...VALID, date: '2027-03-06', message: 'Gala at the NGV' }, ENV, r.fn);
  assert.deepEqual(res, { status: 200, body: { ok: true } });
  assert.equal(r.calls.length, 1);
  const { url, init, payload } = r.calls[0];
  assert.equal(url, 'https://api.resend.com/emails');
  assert.equal((init.headers as Record<string, string>).Authorization, 'Bearer re_test');
  assert.equal(payload.from, DEFAULT_FROM);
  assert.deepEqual(payload.to, [DEFAULT_TO]);
  assert.equal(payload.reply_to, 'jane@example.com');
  assert.equal(payload.subject, 'New enquiry — Jane Client · Sat, 6 Mar 2027');
  assert.match(payload.text, /Package: Event Story \(\$1,490\)/);
  assert.match(payload.text, /Gala at the NGV/);
  assert.match(payload.html, /\/assets\/logo-mark\.png/);
});

test('enquiries go to the main Gmail inbox by default', () => {
  assert.equal(DEFAULT_TO, 'nowaki.visuals@gmail.com');
});

test('ENQUIRY_TO and ENQUIRY_FROM override the defaults', async () => {
  const r = fakeResend();
  await handleEnquiry(VALID, { ...ENV, ENQUIRY_TO: 'inbox@example.com', ENQUIRY_FROM: 'Site <a@example.com>' }, r.fn);
  assert.deepEqual(r.calls[0].payload.to, ['inbox@example.com']);
  assert.equal(r.calls[0].payload.from, 'Site <a@example.com>');
});

test('non-object bodies are rejected', async () => {
  for (const body of [null, 'hello', 42, ['a']]) {
    const res = await handleEnquiry(body, ENV, fakeResend().fn);
    assert.deepEqual(res, { status: 400, body: { error: 'Invalid request.' } });
  }
});

test('name is required', async () => {
  const r = fakeResend();
  const res = await handleEnquiry({ ...VALID, name: '   ' }, ENV, r.fn);
  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { error: 'Please enter your name.' });
  assert.equal(r.calls.length, 0);
});

test('invalid email is rejected', async () => {
  for (const email of ['', 'jane', 'jane@example', 'a b@example.com', 'x@y.com, z@w.com']) {
    const res = await handleEnquiry({ ...VALID, email }, ENV, fakeResend().fn);
    assert.deepEqual(res.body, { error: 'Please enter a valid email address.' }, email);
  }
});

test('missing API key returns 500 without calling Resend', async () => {
  const r = fakeResend();
  const res = await handleEnquiry(VALID, {}, r.fn);
  assert.equal(res.status, 500);
  assert.equal(r.calls.length, 0);
});

test('spam-trap field: still emailed, subject flagged', async () => {
  const r = fakeResend();
  const res = await handleEnquiry({ ...VALID, hp_nv: 'Acme Pty Ltd' }, ENV, r.fn);
  assert.equal(res.status, 200);
  assert.match(r.calls[0].payload.subject, /^\[Possible spam\] New enquiry — Jane Client/);
  assert.match(r.calls[0].payload.text, /Possible spam: hidden spam-trap field was filled in/);
});

test('sent too fast: still emailed, subject flagged with the time', async () => {
  const r = fakeResend();
  await handleEnquiry({ ...VALID, elapsed: 1234 }, ENV, r.fn);
  assert.match(r.calls[0].payload.subject, /^\[Possible spam\]/);
  assert.match(r.calls[0].payload.text, /sent 1\.2s after the page loaded/);
});

test('normal enquiry has no spam flag', async () => {
  const r = fakeResend();
  await handleEnquiry(VALID, ENV, r.fn);
  assert.doesNotMatch(r.calls[0].payload.subject, /Possible spam/);
});

test('unknown or prototype-named packages fall back to Custom without crashing', async () => {
  for (const pkg of ['platinum', 'constructor', '__proto__', 'toString', 7]) {
    const r = fakeResend();
    const res = await handleEnquiry({ ...VALID, package: pkg }, ENV, r.fn);
    assert.equal(res.status, 200, String(pkg));
    assert.match(r.calls[0].payload.text, /Package: Custom \/ not sure/);
  }
});

test('services: only for Custom, filtered and de-duplicated', async () => {
  let r = fakeResend();
  await handleEnquiry(
    { ...VALID, package: 'custom', services: ['photography', 'rush', 'photography', 'hacking', 'constructor', 3] },
    ENV,
    r.fn,
  );
  assert.match(r.calls[0].payload.text, /Services: Photography, Rush delivery\n/);

  r = fakeResend();
  await handleEnquiry({ ...VALID, package: 'event-story', services: ['photography'] }, ENV, r.fn);
  assert.doesNotMatch(r.calls[0].payload.text, /Services:/);
});

test('newlines in the name cannot inject email headers', async () => {
  const r = fakeResend();
  await handleEnquiry({ ...VALID, name: 'Jane\r\nBcc: evil@example.com' }, ENV, r.fn);
  assert.equal(r.calls[0].payload.subject, 'New enquiry — Jane Bcc: evil@example.com');
  assert.doesNotMatch(r.calls[0].payload.subject, /[\r\n]/);
});

test('HTML in fields is escaped in the HTML email', async () => {
  const r = fakeResend();
  await handleEnquiry({ ...VALID, name: '<b>Jane</b>', message: '<script>x</script>' }, ENV, r.fn);
  const { html } = r.calls[0].payload;
  assert.match(html, /&lt;b&gt;Jane&lt;\/b&gt;/);
  assert.match(html, /&lt;script&gt;x&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test('source page and package link appear in the footer, sanitised', async () => {
  const r = fakeResend();
  await handleEnquiry({ ...VALID, source_page: 'album<x>', source_package: 'event-story' }, ENV, r.fn);
  assert.match(r.calls[0].payload.text, /Came from: albumx · package link: event-story/);
  const r2 = fakeResend();
  await handleEnquiry(VALID, ENV, r2.fn);
  assert.match(r2.calls[0].payload.text, /Came from: direct/);
});

test('Resend error or network failure returns 502', async () => {
  assert.equal((await handleEnquiry(VALID, ENV, fakeResend(422).fn)).status, 502);
  const broken = (async () => {
    throw new TypeError('fetch failed');
  }) as unknown as typeof fetch;
  assert.deepEqual(await handleEnquiry(VALID, ENV, broken), {
    status: 502,
    body: { error: 'Sorry — your enquiry could not be sent.' },
  });
});

test('formatDate accepts real dates and rejects impossible ones', () => {
  assert.equal(formatDate('2026-12-25'), 'Fri, 25 Dec 2026');
  assert.equal(formatDate('2027-02-31'), '');
  assert.equal(formatDate('25/12/2026'), '');
  assert.equal(formatDate(''), '');
});
