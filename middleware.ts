/**
 * Vercel Routing Middleware: the whole site behind a password (HTTP Basic auth).
 *
 * The ultrasound engine (js/, served as /engine/*.js) is Yuriy Bronshteyn's proprietary code
 * (LICENSE.txt): a public deployment would hand it to anyone with the URL. So every request,
 * the engine files and the models included, needs the password set in the Vercel project's
 * environment variables SITE_USER and SITE_PASSWORD. Without them the site answers 503: it
 * fails closed, never open.
 */
import { next } from '@vercel/functions';

export const config = { runtime: 'nodejs' };

export default function middleware(request: Request) {
  const user = process.env.SITE_USER ?? 'trainee', pass = process.env.SITE_PASSWORD;
  if (!pass) return new Response('Not configured: set SITE_PASSWORD in the Vercel project.', { status: 503 });
  const auth = request.headers.get('authorization') ?? '';
  if (auth.startsWith('Basic ')) {
    const [u, ...rest] = Buffer.from(auth.slice(6), 'base64').toString('utf8').split(':');
    if (u === user && rest.join(':') === pass) return next();
  }
  return new Response('Password required.', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Bedside Ultrasound", charset="UTF-8"' } });
}
