// Contact-form enquiry → email through Resend (https://resend.com).
// Used by app/api/enquiry/route.ts. Kept free of Next.js imports (and of TS-only syntax
// like enums) so `node --test` can run it directly; see tests/enquiry.test.ts.
//
// Environment variables (Vercel → Project → Settings → Environment Variables):
//   RESEND_API_KEY  required  Resend API key (sending access). Never commit it.
//   ENQUIRY_TO      optional  Inbox that receives enquiries. Default: DEFAULT_TO below.
//   ENQUIRY_FROM    optional  Sender; its domain must be verified in Resend.

// TEMPORARY (2026-12-08): enquiries go to website@ while the site is tested.
// Switch back to 'nowaki.visuals@gmail.com' when confirmed (My Computer (Task) 005).
export const DEFAULT_TO = 'website@nowakivisuals.com.au';
export const DEFAULT_FROM = 'nowaki visuals website <enquiries@nowakivisuals.com.au>';
// Logo images in the email are loaded from the live site.
const SITE_URL = 'https://nowakivisuals.com.au';

const PACKAGES: Record<string, string> = {
  'event-story': 'Event Story ($1,490)',
  'event-essentials': 'Event Essentials ($590)',
  custom: 'Custom / not sure',
};
const SERVICES: Record<string, string> = {
  photography: 'Photography',
  videography: 'Videography',
  'second-shooter': 'Second shooter',
  rush: 'Rush delivery',
  vertical: 'Vertical 9:16 video',
};
const EMAIL_RE = /^[^\s@<>()",;]+@[^\s@<>()",;]+\.[^\s@<>()",;]+$/;
export const MIN_FILL_MS = 3000; // real people take longer than this to fill the form

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, ' ');
const tag = (v: unknown) => str(v, 60).replace(/[^\w.-]/g, '');
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function formatDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const d = new Date(iso + 'T00:00:00Z');
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso) return ''; // rejects e.g. 31 Feb
  return d.toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export type EnquiryEnv = { RESEND_API_KEY?: string; ENQUIRY_TO?: string; ENQUIRY_FROM?: string };
export type EnquiryResult = { status: number; body: { ok: true } | { error: string } };

/**
 * Validates an enquiry and emails it. `body` is the parsed JSON request body (null if it
 * wasn't valid JSON). Returns the HTTP status and JSON body to send back to the browser.
 */
export async function handleEnquiry(
  body: unknown,
  env: EnquiryEnv,
  fetchFn: typeof fetch = fetch,
): Promise<EnquiryResult> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { status: 400, body: { error: 'Invalid request.' } };
  }
  const b = body as Record<string, unknown>;

  // Bot signals: a hidden field people never see was filled in, or the form was sent impossibly fast.
  // These enquiries are still emailed (subject flagged "[Possible spam]") so a real client who
  // trips a signal, e.g. via browser autofill, is never silently lost.
  const flags: string[] = [];
  if (str(b.hp_nv, 200)) flags.push('hidden spam-trap field was filled in');
  if (typeof b.elapsed === 'number' && b.elapsed < MIN_FILL_MS) {
    flags.push(`sent ${Math.max(0, Math.round(b.elapsed / 100) / 10)}s after the page loaded`);
  }

  const name = oneLine(str(b.name, 120));
  const email = str(b.email, 200);
  const message = str(b.message, 5000);
  const date = formatDate(str(b.date, 10));
  const pkgId = typeof b.package === 'string' && Object.hasOwn(PACKAGES, b.package) ? b.package : 'custom';
  const services =
    pkgId === 'custom' && Array.isArray(b.services)
      ? [...new Set(b.services)].filter((s): s is string => typeof s === 'string' && Object.hasOwn(SERVICES, s)).map((s) => SERVICES[s])
      : [];
  const sourcePackage = tag(b.source_package);
  const sourcePage = tag(b.source_page) || 'direct';

  if (!name) return { status: 400, body: { error: 'Please enter your name.' } };
  if (!EMAIL_RE.test(email)) return { status: 400, body: { error: 'Please enter a valid email address.' } };

  const key = env.RESEND_API_KEY;
  if (!key) {
    console.error('enquiry: RESEND_API_KEY is not set');
    return { status: 500, body: { error: 'The enquiry form is not set up yet.' } };
  }

  const rows: [string, string][] = [
    ['Name', name],
    ['Email', email],
    ['Package', PACKAGES[pkgId]],
    ...(services.length ? [['Services', services.join(', ')] as [string, string]] : []),
    ['Event date', date || 'Not given'],
  ];
  const meta =
    `Came from: ${sourcePage}${sourcePackage ? ` · package link: ${sourcePackage}` : ''}` +
    (flags.length ? ` · Possible spam: ${flags.join('; ')}` : '');

  const text = [
    'New enquiry from the nowaki visuals website.',
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    '',
    'Message:',
    message || '(no message)',
    '',
    '—',
    meta,
    'Reply to this email to answer the client directly.',
  ].join('\n');

  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#F7F7F5;font-family:Helvetica,Arial,sans-serif;color:#141414">
<div style="max-width:560px;margin:0 auto;background:#fff;padding:32px;border:1px solid #DCDCD9">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;border-collapse:collapse"><tr>
<td style="padding:0 10px 0 0;vertical-align:middle"><a href="${SITE_URL}" style="text-decoration:none"><img src="${SITE_URL}/assets/logo-mark.png" width="33" height="36" alt="" style="display:block;border:0;height:36px;width:33px"></a></td>
<td style="vertical-align:middle"><a href="${SITE_URL}" style="text-decoration:none;color:#141414"><img src="${SITE_URL}/assets/logo-wordmark.png" width="104" height="20" alt="nowaki visuals" style="display:block;border:0;height:20px;width:104px;font-size:16px;font-weight:600;color:#141414"></a></td>
</tr></table>
<div style="height:1px;background:#DCDCD9;margin:0 0 24px;line-height:1px;font-size:1px">&nbsp;</div>
<p style="margin:0 0 4px;font-size:13px;color:#7A7A78;text-transform:uppercase;letter-spacing:.08em">New enquiry</p>
<h1 style="margin:0 0 24px;font-size:24px;line-height:1.25">${esc(name)}</h1>
<table style="width:100%;border-collapse:collapse;font-size:15px;line-height:1.5">
${rows.map(([k, v]) => `<tr><td style="padding:10px 16px 10px 0;border-top:1px solid #DCDCD9;color:#5C5C5C;white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:10px 0;border-top:1px solid #DCDCD9">${esc(v)}</td></tr>`).join('\n')}
</table>
<p style="margin:24px 0 8px;font-size:13px;color:#5C5C5C">Message</p>
<div style="font-size:15px;line-height:1.6;white-space:pre-wrap">${message ? esc(message) : '<span style="color:#7A7A78">(no message)</span>'}</div>
<p style="margin:32px 0 0;padding-top:16px;border-top:1px solid #DCDCD9;font-size:12px;color:#7A7A78">${esc(meta)}<br>Reply to this email to answer the client directly.</p>
</div></body></html>`;

  try {
    const r = await fetchFn('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.ENQUIRY_FROM || DEFAULT_FROM,
        to: [env.ENQUIRY_TO || DEFAULT_TO],
        reply_to: email,
        subject: `${flags.length ? '[Possible spam] ' : ''}New enquiry — ${name}${date ? ` · ${date}` : ''}`,
        text,
        html,
      }),
    });
    if (!r.ok) {
      console.error('enquiry: Resend error', r.status, (await r.text()).slice(0, 500));
      return { status: 502, body: { error: 'Sorry — your enquiry could not be sent.' } };
    }
  } catch (err) {
    console.error('enquiry: network error', err);
    return { status: 502, body: { error: 'Sorry — your enquiry could not be sent.' } };
  }

  return { status: 200, body: { ok: true } };
}
