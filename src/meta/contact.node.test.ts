import { afterEach, describe, expect, it, vi } from 'vitest';
import handler from '../../api/contact';

const post = (body: unknown, ip = '203.0.113.1') =>
  handler.fetch(new Request('https://example.test/api/contact', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify(body),
  }));
const good = { topic: 'mistake', name: 'Ann', email: 'ann@example.com', message: 'The left kidney label is off.', context: 'Renal scan, Left flank, female patient', page: 'https://pocus-bedside-simulator.vercel.app/' };

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('api/contact', () => {
  it('answers 503 when the mail settings are missing', async () => {
    vi.stubEnv('RESEND_API_KEY', ''); vi.stubEnv('CONTACT_TO_EMAIL', '');
    expect((await post(good)).status).toBe(503);
  });

  it('only takes POST', async () => {
    const r = await handler.fetch(new Request('https://example.test/api/contact'));
    expect(r.status).toBe(405);
  });

  it('checks the fields', async () => {
    vi.stubEnv('RESEND_API_KEY', 'k'); vi.stubEnv('CONTACT_TO_EMAIL', 'a@example.com');
    expect((await post({ ...good, name: '' }, '203.0.113.2')).status).toBe(400);
    expect((await post({ ...good, email: 'nope' }, '203.0.113.2')).status).toBe(400);
    expect((await post({ ...good, message: '' }, '203.0.113.2')).status).toBe(400);
  });

  it('drops a filled honeypot without sending', async () => {
    vi.stubEnv('RESEND_API_KEY', 'k'); vi.stubEnv('CONTACT_TO_EMAIL', 'a@example.com');
    const send = vi.fn(); vi.stubGlobal('fetch', send);
    expect((await post({ ...good, website: 'spam' }, '203.0.113.3')).status).toBe(200);
    expect(send).not.toHaveBeenCalled();
  });

  it('sends plain text through Resend to every listed address', async () => {
    vi.stubEnv('RESEND_API_KEY', 'k'); vi.stubEnv('CONTACT_TO_EMAIL', 'a@example.com, b@example.com');
    const send = vi.fn(async () => new Response('{}', { status: 200 })); vi.stubGlobal('fetch', send);
    expect((await post(good, '203.0.113.4')).status).toBe(200);
    const sent = JSON.parse((send.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent.to).toEqual(['a@example.com', 'b@example.com']);
    expect(sent.reply_to).toBe('ann@example.com');
    expect(sent.subject).toBe('POCUS Bedside Simulator: something looks wrong from Ann');
    expect(sent.text).toContain('Looking at: Renal scan, Left flank, female patient');
    expect(sent.html).toBeUndefined();
  });

  it('slows down a flood from one address', async () => {
    vi.stubEnv('RESEND_API_KEY', 'k'); vi.stubEnv('CONTACT_TO_EMAIL', 'a@example.com');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })));
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await post(good, '203.0.113.9')).status);
    expect(codes).toEqual([200, 200, 200, 200, 200, 429]);
  });
});
