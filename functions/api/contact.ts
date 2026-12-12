/**
 * POST /api/contact — receives the website's contact form.
 *
 * Delivery is configured in the Cloudflare Pages project
 * (Settings → Variables and Secrets, and Bindings). Any combination of
 * channels can be enabled; a message counts as delivered when at least one
 * channel accepts it.
 *
 *   RESEND_API_KEY + CONTACT_TO_EMAIL   e-mail through Resend
 *                                       (CONTACT_FROM_EMAIL: a sender on a verified domain)
 *   CONTACT_WEBHOOK_URL                 JSON POST — `text` (Slack) and `content` (Discord)
 *   CONTACT_SUBMISSIONS                 KV namespace binding: every message stored as JSON,
 *                                       also used for per-IP rate limiting
 *
 * With nothing configured the endpoint answers 503 `not_configured` and the
 * form says so honestly instead of pretending the message was sent.
 *
 * Accepts JSON (the enhanced form) and urlencoded / multipart posts (the same
 * form without JavaScript, which receives a small HTML page in return).
 */

interface Env {
  RESEND_API_KEY?: string;
  CONTACT_TO_EMAIL?: string;
  CONTACT_FROM_EMAIL?: string;
  CONTACT_WEBHOOK_URL?: string;
  CONTACT_SUBMISSIONS?: KVNamespace;
  /** Extra origins allowed to post, comma-separated (same origin is always allowed). */
  ALLOWED_ORIGINS?: string;
}

interface Submission {
  name: string;
  email: string;
  company: string;
  services: string[];
  message: string;
}

interface Meta {
  id: string;
  receivedAt: string;
  page: string;
  country: string;
}

type Field = keyof Submission;
type FieldErrors = Partial<Record<Field, string>>;

const SERVICES: Record<string, string> = {
  websites: 'Premium Website Development',
  commerce: 'E-commerce Development',
  ai: 'AI Automation & Intelligent Systems',
  strategy: 'Digital Strategy',
  creative: 'Creative Direction',
  interactive: 'Interactive Digital Experiences',
};

const LIMITS = { name: 120, email: 254, company: 160, message: 5000, body: 32_768 };
const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:".]+(\.[^\s@<>()[\]\\,;:".]+)+$/;
const RATE = { max: 5, windowSeconds: 600 };
/** Real people take longer than this to fill the form in. */
const MIN_FILL_MS = 2500;

const BASE_HEADERS = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
};

/* ── Entry points ─────────────────────────────────────────────────── */

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  // The enhanced form asks for JSON, and so does any client that posts JSON;
  // a plain HTML form post (no JavaScript) gets a page back.
  const accept = request.headers.get('accept') ?? '';
  const posted = request.headers.get('content-type') ?? '';
  const wantsJson = accept.includes('application/json') || (posted.includes('application/json') && !accept.includes('text/html'));
  const reply = (status: number, body: ApiBody) => (wantsJson ? json(status, body) : page(status, body));

  try {
    if (!originAllowed(request, env)) return reply(403, { ok: false, error: 'forbidden', message: 'This form can only be sent from the AUREVIA website.' });

    const length = Number(request.headers.get('content-length') ?? 0);
    if (length > LIMITS.body) return reply(413, { ok: false, error: 'too_large', message: 'That message is too long to send. Please shorten it.' });

    const raw = await readBody(request);
    if (!raw) return reply(415, { ok: false, error: 'unsupported', message: 'The form could not be read. Please try again.' });

    // Spam traps: a filled hidden field, or a form completed faster than a person could.
    // Bots get the same success response, so there is nothing to learn from it.
    const honeypot = typeof raw.website === 'string' && raw.website.trim() !== '';
    const startedAt = Number(raw.startedAt);
    const tooFast = Number.isFinite(startedAt) && startedAt > 0 && Date.now() - startedAt < MIN_FILL_MS;
    if (honeypot || tooFast) return reply(200, { ok: true });

    const { data, errors } = validate(raw);
    if (Object.keys(errors).length) {
      return reply(422, { ok: false, error: 'invalid', message: 'Some fields need your attention.', fields: errors });
    }

    const channels = configuredChannels(env);
    if (!channels.length) {
      return reply(503, {
        ok: false,
        error: 'not_configured',
        message: 'The contact service is not connected yet, so your message could not be sent.',
      });
    }

    const ip = request.headers.get('cf-connecting-ip') ?? '';
    if (env.CONTACT_SUBMISSIONS && ip && (await rateLimited(env.CONTACT_SUBMISSIONS, ip))) {
      return reply(429, { ok: false, error: 'rate_limited', message: 'You have sent several messages in a short time. Please wait a few minutes and try again.' });
    }

    const meta: Meta = {
      id: crypto.randomUUID(),
      receivedAt: new Date().toISOString(),
      page: safePage(request.headers.get('referer')),
      country: request.headers.get('cf-ipcountry') ?? '',
    };

    const results = await Promise.allSettled(channels.map((send) => send(env, data, meta)));
    const delivered = results.some((r) => r.status === 'fulfilled');
    results.forEach((r) => r.status === 'rejected' && console.error('contact delivery failed:', String(r.reason)));

    if (!delivered) {
      return reply(502, { ok: false, error: 'delivery_failed', message: 'Your message could not be delivered just now. Please try again in a moment.' });
    }
    return reply(200, { ok: true, id: meta.id });
  } catch (err) {
    console.error('contact handler error:', String(err));
    return reply(500, { ok: false, error: 'server_error', message: 'Something went wrong on our side. Please try again.' });
  }
};

export const onRequest: PagesFunction<Env> = async ({ request }) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...BASE_HEADERS, allow: 'POST, OPTIONS' } });
  return json(405, { ok: false, error: 'method_not_allowed', message: 'Use POST to send the contact form.' }, { allow: 'POST, OPTIONS' });
};

/* ── Request handling ─────────────────────────────────────────────── */

function originAllowed(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin');
  // Browsers send Origin on cross-origin and on all POSTs from modern engines;
  // its absence means a same-origin form post or a non-browser client.
  if (!origin || origin === 'null') return origin !== 'null';
  if (origin === new URL(request.url).origin) return true;
  const extra = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return extra.includes(origin);
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const type = request.headers.get('content-type') ?? '';
  if (type.includes('application/json')) {
    const data: unknown = await request.json().catch(() => null);
    return data && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  }
  if (type.includes('application/x-www-form-urlencoded') || type.includes('multipart/form-data')) {
    const form = await request.formData();
    const out: Record<string, unknown> = {};
    const services: string[] = [];
    form.forEach((value, key) => {
      if (typeof value !== 'string') return;
      if (key === 'services') services.push(value);
      else out[key] = value;
    });
    out.services = services;
    return out;
  }
  return null;
}

const text = (v: unknown) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim() : '');
const line = (v: unknown) => text(v).replace(/\s+/g, ' ');

function validate(raw: Record<string, unknown>): { data: Submission; errors: FieldErrors } {
  const name = line(raw.name);
  const email = line(raw.email).toLowerCase();
  const company = line(raw.company);
  const message = text(raw.message);
  const list = Array.isArray(raw.services) ? raw.services : typeof raw.services === 'string' ? raw.services.split(',') : [];
  const services = [...new Set(list.map(line).filter((s) => s in SERVICES))];

  const errors: FieldErrors = {};
  if (name.length < 2) errors.name = 'Please tell us your name.';
  else if (name.length > LIMITS.name) errors.name = `Please keep your name under ${LIMITS.name} characters.`;
  if (!email) errors.email = 'Please enter your email address.';
  else if (email.length > LIMITS.email || !EMAIL_RE.test(email)) errors.email = 'Please enter a valid email address.';
  if (company.length > LIMITS.company) errors.company = `Please keep this under ${LIMITS.company} characters.`;
  if (message.length < 10) errors.message = 'Please write a sentence or two about your project.';
  else if (message.length > LIMITS.message) errors.message = `Please keep your message under ${LIMITS.message} characters.`;

  return { data: { name, email, company, services, message }, errors };
}

async function rateLimited(kv: KVNamespace, ip: string): Promise<boolean> {
  const key = `ratelimit:${ip}`;
  const count = Number((await kv.get(key)) ?? 0);
  if (count >= RATE.max) return true;
  await kv.put(key, String(count + 1), { expirationTtl: RATE.windowSeconds });
  return false;
}

function safePage(referer: string | null): string {
  if (!referer) return '';
  try {
    const u = new URL(referer);
    return u.pathname + u.hash;
  } catch {
    return '';
  }
}

/* ── Delivery channels ────────────────────────────────────────────── */

type Channel = (env: Env, s: Submission, meta: Meta) => Promise<void>;

function configuredChannels(env: Env): Channel[] {
  const channels: Channel[] = [];
  if (env.RESEND_API_KEY && env.CONTACT_TO_EMAIL) channels.push(sendEmail);
  if (env.CONTACT_WEBHOOK_URL) channels.push(sendWebhook);
  if (env.CONTACT_SUBMISSIONS) channels.push(store);
  return channels;
}

const serviceNames = (s: Submission) => s.services.map((id) => SERVICES[id]).join(', ');

function plain(s: Submission, meta: Meta): string {
  return [
    `New project enquiry from the AUREVIA website`,
    ``,
    `Name: ${s.name}`,
    `Email: ${s.email}`,
    s.company ? `Company: ${s.company}` : '',
    s.services.length ? `Interested in: ${serviceNames(s)}` : '',
    ``,
    s.message,
    ``,
    `— ${meta.receivedAt}${meta.page ? ` · sent from ${meta.page}` : ''} · ref ${meta.id}`,
  ]
    .filter((l, i, all) => l !== '' || all[i - 1] !== '')
    .join('\n');
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function html(s: Submission, meta: Meta): string {
  const row = (label: string, value: string) =>
    value ? `<tr><td style="padding:6px 16px 6px 0;color:#8a919b;font:12px/1.5 monospace;text-transform:uppercase;letter-spacing:.08em;vertical-align:top">${label}</td><td style="padding:6px 0;color:#0c0e11">${escapeHtml(value)}</td></tr>` : '';
  return `<div style="font:15px/1.6 -apple-system,Segoe UI,Roboto,sans-serif;color:#0c0e11;max-width:620px">
<p style="font:12px/1.5 monospace;letter-spacing:.12em;text-transform:uppercase;color:#3b7bff;margin:0 0 16px">AUREVIA — new project enquiry</p>
<table style="border-collapse:collapse;margin:0 0 20px">${row('Name', s.name)}${row('Email', s.email)}${row('Company', s.company)}${row('Interested in', serviceNames(s))}</table>
<div style="white-space:pre-wrap;border-left:2px solid #3b7bff;padding:4px 0 4px 16px">${escapeHtml(s.message)}</div>
<p style="font:12px/1.5 monospace;color:#8a919b;margin:24px 0 0">${escapeHtml(meta.receivedAt)}${meta.page ? ` · ${escapeHtml(meta.page)}` : ''} · ref ${meta.id}</p>
</div>`;
}

const sendEmail: Channel = async (env, s, meta) => {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.CONTACT_FROM_EMAIL || 'AUREVIA Website <onboarding@resend.dev>',
      to: env.CONTACT_TO_EMAIL!.split(',').map((a) => a.trim()).filter(Boolean),
      reply_to: s.email,
      subject: `Project enquiry — ${s.name}${s.company ? ` · ${s.company}` : ''}`,
      text: plain(s, meta),
      html: html(s, meta),
    }),
  });
  if (!res.ok) throw new Error(`email provider responded ${res.status}`);
};

const sendWebhook: Channel = async (env, s, meta) => {
  const body = plain(s, meta);
  const res = await fetch(env.CONTACT_WEBHOOK_URL!, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: body, content: body.slice(0, 1900), submission: { ...s, ...meta } }),
  });
  if (!res.ok) throw new Error(`webhook responded ${res.status}`);
};

const store: Channel = async (env, s, meta) => {
  await env.CONTACT_SUBMISSIONS!.put(`submission:${meta.receivedAt}:${meta.id}`, JSON.stringify({ ...s, ...meta }), {
    metadata: { name: s.name, email: s.email, receivedAt: meta.receivedAt },
  });
};

/* ── Responses ────────────────────────────────────────────────────── */

interface ApiBody {
  ok: boolean;
  id?: string;
  error?: string;
  message?: string;
  fields?: FieldErrors;
}

function json(status: number, body: ApiBody, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...BASE_HEADERS, 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}

/** The answer for the form posted without JavaScript: a small, on-brand page. */
function page(status: number, body: ApiBody): Response {
  const title = body.ok ? 'Thank you.' : 'Not sent.';
  const lead = body.ok
    ? 'Your message has reached AUREVIA. We will get back to you personally.'
    : `${escapeHtml(body.message ?? 'The message could not be sent.')}`;
  const list = body.fields
    ? `<ul>${Object.values(body.fields)
        .map((m) => `<li>${escapeHtml(String(m))}</li>`)
        .join('')}</ul>`
    : '';
  const doc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${body.ok ? 'Message sent' : 'Message not sent'} — AUREVIA</title>
<style>html{background:#050608;color:#b6bcc4;font:17px/1.6 -apple-system,'Segoe UI',Roboto,sans-serif}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px}main{max-width:560px}p.k{font:12px/1.5 ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:#8fb3ff;margin:0 0 28px}h1{font-size:clamp(44px,9vw,88px);line-height:.9;letter-spacing:-.04em;text-transform:uppercase;color:#e7e9ec;margin:0 0 24px}a{display:inline-block;margin-top:28px;padding:16px 24px;color:#050608;background:#e7e9ec;text-decoration:none;font-weight:600;letter-spacing:.06em;text-transform:uppercase;font-size:13px}ul{padding-left:18px}</style></head>
<body><main><p class="k">AUREVIA Development Technologies</p><h1>${title}</h1><p>${lead}</p>${list}<a href="/${body.ok ? '' : '#contact'}">${body.ok ? 'Return to AUREVIA' : 'Back to the form'}</a></main></body></html>`;
  return new Response(doc, { status, headers: { ...BASE_HEADERS, 'content-type': 'text/html; charset=utf-8' } });
}
