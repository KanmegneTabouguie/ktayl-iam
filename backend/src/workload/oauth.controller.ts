import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { WorkloadService } from './workload.service.js';
import { TokenRequestDto } from './dto/token-request.dto.js';
import { TokenResponseDto } from './dto/workload-responses.dto.js';
import { Public } from '../auth/public.decorator.js';

/**
 * IGA-09 / S062 (ADR-020) — the OAuth2 **client-credentials** token endpoint for workload identities. Public
 * (no human session — it authenticates the caller via its client_id + client_secret), then issues a
 * short-lived scoped token. Bad credentials → 401 (the service decides); disabled feature → 503.
 */
@ApiTags('workload')
@Controller('oauth')
export class OAuthController {
  constructor(private readonly workload: WorkloadService) {}

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } }) // tighter: brute-force protection on client-credentials
  @Post('token')
  @HttpCode(200)
  @ApiOkResponse({ type: TokenResponseDto })
  token(@Body() dto: TokenRequestDto): Promise<TokenResponseDto> {
    return this.workload.issueToken(dto.client_id, dto.client_secret, dto.scope);
  }
}
