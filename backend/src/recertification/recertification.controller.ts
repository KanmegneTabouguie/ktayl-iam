import { Controller, Get, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { RecertificationService } from './recertification.service.js';
import type { AuthUser } from '../auth/oidc.strategy.js';

/** matricule of the signed-in user (the global AuthenticatedGuard guarantees a session). */
function actorOf(req: Request): string {
  return (req.user as AuthUser | undefined)?.username ?? 'unknown';
}

/**
 * IGA-03 / S052 (ADR-022) — the reviewer's recertification queue + decisions. Self-service for the assigned
 * reviewer (the role owner): see your pending items and certify / revoke each. The service enforces
 * assigned-reviewer-only + no self-review; not @AdminOnly (reviewers are regular users who own a role).
 */
@Controller('recertifications')
export class RecertificationController {
  constructor(private readonly recert: RecertificationService) {}

  /** The signed-in reviewer's pending items. */
  @Get('mine')
  mine(@Req() req: Request) {
    return this.recert.listForReviewer(actorOf(req));
  }

  /** Certify (confirm still needed) — resets the yearly clock. */
  @Post(':id/certify')
  certify(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.recert.certify(id, actorOf(req));
  }

  /** Revoke (no longer needed) — removes the access. */
  @Post(':id/revoke')
  revoke(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.recert.revoke(id, actorOf(req));
  }
}
