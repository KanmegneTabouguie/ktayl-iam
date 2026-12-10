import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../config/configuration.js';

export interface MailMessage {
  to: string | string[];
  subject: string;
  html: string;
}

/**
 * #63 — Transactional email via **Resend** (the shared-infra mail capability). This is the SEND path;
 * it is NOT Stalwart (which only *provisions mailboxes* at onboarding). Env-gated: a blank
 * `RESEND_API_KEY` makes {@link send} a **logged no-op** (so dev + tests never actually send),
 * mirroring how the sync/stalwart legs degrade gracefully. Per-project isolation is the Resend tag
 * `app:ktayl-iam` on a verified-domain `from` (`noreply@kanmegne.com`) — shared-infra/docs/email.md.
 */
@Injectable()
export class MailerService {
  private readonly log = new Logger(MailerService.name);
  private readonly apiKey: string;
  private readonly from: string;
  private readonly replyTo: string;

  constructor(config: ConfigService) {
    const m = config.get<AppConfig['mail']>('mail')!;
    this.apiKey = m.resendApiKey;
    this.from = m.from;
    this.replyTo = m.replyTo;
  }

  /** True when a Resend key is wired (so callers can skip work when mail is off). */
  get enabled(): boolean {
    return Boolean(this.apiKey);
  }

  /**
   * Best-effort send via the Resend REST API. Returns `true` if Resend accepted it, `false` if it was
   * skipped (no key) or failed. **Never throws** — a mail failure must never break a business action.
   */
  async send(msg: MailMessage): Promise<boolean> {
    const to = Array.isArray(msg.to) ? msg.to : [msg.to];
    if (!this.apiKey) {
      this.log.log(`mail skipped (no RESEND_API_KEY): "${msg.subject}" -> ${to.join(', ')}`);
      return false;
    }
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: this.from,
          to,
          subject: msg.subject,
          html: msg.html,
          ...(this.replyTo ? { reply_to: this.replyTo } : {}),
          tags: [{ name: 'app', value: 'ktayl-iam' }],
        }),
      });
      if (!res.ok) {
        this.log.warn(`mail send failed (${res.status}): ${await res.text().catch(() => '')}`);
        return false;
      }
      return true;
    } catch (e) {
      this.log.warn(`mail send error: ${String(e)}`);
      return false;
    }
  }
}
