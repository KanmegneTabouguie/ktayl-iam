import { Body, Controller, Param, ParseUUIDPipe, Patch, Post, Req } from '@nestjs/common';
import { ApiCreatedResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { WorkloadService } from './workload.service.js';
import { UpdateWorkloadPolicyDto } from './dto/update-workload-policy.dto.js';
import { WorkloadCredentialDto } from './dto/workload-responses.dto.js';
import type { AuthUser } from '../auth/oidc.strategy.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';

function actorOf(req: Request): string {
  return (req.user as AuthUser | undefined)?.username ?? 'unknown';
}

/**
 * IGA-09 / S062 (ADR-020) — admin governance of a workload identity's credential. Minting/rotating the
 * client-credentials secret is a governance action (admin-only). The secret is returned ONCE here and never
 * stored in clear (scrypt hash only).
 */
@ApiTags('workload')
@AdminOnly()
@Controller('service-accounts')
export class WorkloadAdminController {
  constructor(private readonly workload: WorkloadService) {}

  /** Mint (or rotate) the account's workload client credential — the secret is shown once. */
  @Post(':id/workload-credential')
  @ApiCreatedResponse({ type: WorkloadCredentialDto })
  mint(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request): Promise<WorkloadCredentialDto> {
    return this.workload.mintCredential(id, actorOf(req));
  }

  /** Set the account's least-privilege authorization policy (scopes + purpose) — reviewed at recert. */
  @Patch(':id/workload-policy')
  setPolicy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWorkloadPolicyDto,
    @Req() req: Request,
  ) {
    return this.workload.setPolicy(id, dto, actorOf(req));
  }
}
