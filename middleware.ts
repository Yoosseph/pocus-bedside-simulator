/**
 * Vercel Routing Middleware: an optional password (HTTP Basic auth) on the whole site.
 *
 * The site is a public demo (Yoseph, 3 Oct 2026): with no SITE_PASSWORD in the Vercel project's
 * environment variables every request goes through. Set SITE_PASSWORD (and optionally
 * SITE_USER, default `trainee`) to put every request — engine files and models included —
 * behind a login again.
 */
import { next } from '@vercel/functions';

export const config = { runtime: 'nodejs' };

export default function middleware(request: Request) {
  const user = process.env.SITE_USER ?? 'trainee', pass = process.env.SITE_PASSWORD;
  if (!pass) return next();
  const auth = request.headers.get('authorization') ?? '';
  if (auth.startsWith('Basic ')) {
    const [u, ...rest] = Buffer.from(auth.slice(6), 'base64').toString('utf8').split(':');
    if (u === user && rest.join(':') === pass) return next();
  }
  return new Response('Password required.', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Temporary Placeholder Name", charset="UTF-8"' } });
}
