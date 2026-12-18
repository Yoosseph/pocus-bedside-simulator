/**
 * The contact form's server half, and the only code in the project that runs on a server
 * (besides the optional password in middleware.ts). Vercel deploys any file in `api/` as a
 * function; everything else is static.
 *
 * The repository is public, so nothing private is written here. The Resend key and the inbox
 * the messages go to are read from environment variables set in the Vercel project (see
 * "Contact form" in the README). A fork without them answers 503 and the form points the
 * reader at GitHub instead.
 *
 * Self-contained on purpose: Vercel compiles this file on its own, so it imports nothing from
 * the rest of the project. `src/ui/ContactDialog.tsx` mirrors LIMITS and TOPICS.
 */

/** Field limits. The form mirrors them as `maxLength`. */
export const LIMITS = { name: 80, email: 254, message: 4000, page: 500, context: 200 };

/** What the message is about: the value the form sends, and the words in the subject line. */
export const TOPICS: Record<string, string> = {
  feedback: 'Feedback',
  mistake: 'Something looks wrong',
  collaborate: 'Collaboration',
  expertise: 'POCUS expertise enquiry',
  other: 'Message',
};

/** Used until a domain is verified with Resend. Delivers only to the address the Resend
    account was registered with. */
const DEFAULT_FROM = 'POCUS Bedside Simulator <onboarding@resend.dev>';
const MAX_BODY = 16_000;

/* A best-effort brake, not a guarantee: the list lives in one function instance and is gone
   when that instance is recycled. It stops a script from emptying the Resend quota in a
   minute, which is all it is for. */
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 5;
const recent = new Map<string, number[]>();

function allowed(ip: string, now: number): boolean {
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= MAX_PER_WINDOW) {
    recent.set(ip, times);
    return false;
  }
  times.push(now);
  recent.set(ip, times);
  if (recent.size > 5000) recent.clear();
  return true;
}

function reply(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function field(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === 'string' ? value.trim() : '';
}

const handler = {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });

    const key = process.env.RESEND_API_KEY;
    // one address, or several separated by commas
    const to = (process.env.CONTACT_TO_EMAIL ?? '').split(',').map((a) => a.trim()).filter(Boolean);
    if (!key || !to.length) return reply(503, { error: 'The contact form is not set up here.' });

    const raw = await request.text();
    if (raw.length > MAX_BODY) return reply(413, { error: 'That message is too long.' });
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
      body = parsed as Record<string, unknown>;
    } catch {
      return reply(400, { error: 'The message could not be read.' });
    }

    // Hidden from people, filled in by form-stuffing bots. Answer as if it worked so the bot
    // has nothing to adapt to.
    if (field(body, 'website')) return reply(200, { ok: true });

    const name = field(body, 'name').replace(/[\r\n]+/g, ' ');
    const email = field(body, 'email');
    const message = field(body, 'message');
    const page = field(body, 'page');
    const context = field(body, 'context').replace(/[\r\n]+/g, ' ');
    const topic = Object.hasOwn(TOPICS, field(body, 'topic')) ? field(body, 'topic') : 'other';

    if (!name || name.length > LIMITS.name) return reply(400, { error: 'Please add your name.' });
    if (email.length > LIMITS.email || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email))
      return reply(400, { error: 'Please add an email address we can reply to.' });
    if (!message) return reply(400, { error: 'Please write a message.' });
    if (message.length > LIMITS.message) return reply(400, { error: 'That message is too long.' });

    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
    if (!allowed(ip, Date.now())) return reply(429, { error: 'Too many messages from here. Try again in a few minutes.' });

    const lines = [message, '', `From: ${name} <${email}>`, `Topic: ${TOPICS[topic]}`];
    if (context && context.length <= LIMITS.context) lines.push(`Looking at: ${context}`);
    if (/^https?:\/\//.test(page) && page.length <= LIMITS.page) lines.push(`Sent from: ${page}`);

    let sent: Response;
    try {
      sent = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.CONTACT_FROM_EMAIL || DEFAULT_FROM,
          to,
          reply_to: email,
          subject: `POCUS Bedside Simulator: ${TOPICS[topic].toLowerCase()} from ${name}`,
          // Plain text only: nothing a visitor types is ever rendered as HTML.
          text: lines.join('\n'),
        }),
      });
    } catch (error) {
      console.error('contact: could not reach Resend', error);
      return reply(502, { error: 'The message could not be sent.' });
    }
    if (!sent.ok) {
      console.error('contact: Resend refused', sent.status, await sent.text());
      return reply(502, { error: 'The message could not be sent.' });
    }
    return reply(200, { ok: true });
  },
};

export default handler;
