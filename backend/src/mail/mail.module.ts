import { Module } from '@nestjs/common';
import { MailerService } from './mailer.service.js';

/**
 * #63 — Transactional email (Resend, shared-infra). Env-gated: a blank RESEND_API_KEY makes sends a
 * no-op, so this module is safe to import everywhere (dev + tests never send). Global ConfigModule
 * supplies the `mail` config.
 */
@Module({
  providers: [MailerService],
  exports: [MailerService],
})
export class MailModule {}
