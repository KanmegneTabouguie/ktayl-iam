import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { WorkloadService } from './workload.service.js';
import { TokenRequestDto } from './dto/token-request.dto.js';
import { Public } from '../auth/public.decorator.js';

/**
 * IGA-09 / S062 (ADR-020) — the OAuth2 **client-credentials** token endpoint for workload identities. Public
 * (no human session — it authenticates the caller via its client_id + client_secret), then issues a
 * short-lived scoped token. Bad credentials → 401 (the service decides); disabled feature → 503.
 */
@Controller('oauth')
export class OAuthController {
  constructor(private readonly workload: WorkloadService) {}

  @Public()
  @Post('token')
  @HttpCode(200)
  token(@Body() dto: TokenRequestDto) {
    return this.workload.issueToken(dto.client_id, dto.client_secret, dto.scope);
  }
}
