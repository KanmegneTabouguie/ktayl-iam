import { Body, Controller, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { PimService } from './pim.service.js';
import { MarkPrivilegedDto } from './dto/mark-privileged.dto.js';
import { GrantEligibilityDto } from './dto/grant-eligibility.dto.js';
import type { AuthUser } from '../auth/oidc.strategy.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';

/** matricule of the signed-in admin (the global AuthenticatedGuard guarantees a session). */
function actorOf(req: Request): string {
  return (req.user as AuthUser | undefined)?.username ?? 'unknown';
}

/**
 * IGA-07 / S031 — admin API for the PIM foundation: flag a role privileged/JIT, and grant a user
 * eligibility for it. Admin-only (privileged-access governance).
 */
@Controller('pim')
export class PimController {
  constructor(private readonly pim: PimService) {}

  @Post('roles/:id/privileged')
  @AdminOnly()
  markPrivileged(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MarkPrivilegedDto,
    @Req() req: Request,
  ) {
    return this.pim.markRolePrivileged(
      id,
      { maxHours: dto.maxHours, requiresApproval: dto.requiresApproval ?? false, requiresMfa: dto.requiresMfa ?? false },
      actorOf(req),
    );
  }

  @Post('roles/:id/eligibility')
  @AdminOnly()
  grantEligibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GrantEligibilityDto,
    @Req() req: Request,
  ) {
    return this.pim.grantEligibility(dto.userId, id, actorOf(req));
  }
}
