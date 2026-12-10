import { describe, it, expect, vi, afterEach } from 'vitest';
import { MailerService } from './mailer.service.js';

function make(apiKey: string): MailerService {
  const config = {
    get: () => ({ resendApiKey: apiKey, from: 'ktayl-IAM <noreply@iam.kanmegne.com>', replyTo: 'contact@kanmegne.com' }),
  };
  return new MailerService(config as any);
}

describe('MailerService (#63 — Resend, env-gated)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is a no-op (never calls fetch) when no API key is configured', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch' as never);
    const mailer = make('');
    expect(mailer.enabled).toBe(false);
    const ok = await mailer.send({ to: 'x@y.z', subject: 's', html: '<p>h</p>' });
    expect(ok).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('POSTs to Resend with the from, tag and reply_to when a key is set', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch' as never).mockResolvedValue({ ok: true } as never);
    const mailer = make('re_test');
    expect(mailer.enabled).toBe(true);
    const ok = await mailer.send({ to: 'a@b.c', subject: 'Hello', html: '<p>hi</p>' });
    expect(ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, { headers: Record<string, string>; body: string }];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.headers.Authorization).toBe('Bearer re_test');
    const body = JSON.parse(init.body) as Record<string, unknown>;
    expect(String(body.from)).toContain('iam.kanmegne.com');
    expect(body.to).toEqual(['a@b.c']);
    expect(body.reply_to).toBe('contact@kanmegne.com');
    expect(body.tags).toEqual([{ name: 'app', value: 'ktayl-iam' }]);
  });

  it('returns false (never throws) when Resend responds non-2xx', async () => {
    vi.spyOn(globalThis, 'fetch' as never).mockResolvedValue({ ok: false, status: 422, text: async () => 'bad' } as never);
    const ok = await make('re_test').send({ to: 'a@b.c', subject: 's', html: 'h' });
    expect(ok).toBe(false);
  });

  it('returns false (never throws) when fetch itself rejects', async () => {
    vi.spyOn(globalThis, 'fetch' as never).mockRejectedValue(new Error('network'));
    const ok = await make('re_test').send({ to: 'a@b.c', subject: 's', html: 'h' });
    expect(ok).toBe(false);
  });
});
