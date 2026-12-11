import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { SodService } from './sod.service.js';
import { RequestSodExceptionDto } from './dto/request-sod-exception.dto.js';
import { DecideSodExceptionDto } from './dto/decide-sod-exception.dto.js';
import type { AuthUser } from '../auth/oidc.strategy.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';

/** matricule of the signed-in user (the global AuthenticatedGuard guarantees a session). */
function actorOf(req: Request): string {
  return (req.user as AuthUser | undefined)?.username ?? 'unknown';
}

/**
 * IGA-05 / S046 (ADR-021) — SoD exceptions. Requesting an exception is **self-service** (the signed-in user,
 * for their own blocked access); deciding it is **admin/approver-only** and four-eyes (the service rejects
 * self-approval). After an approval, the blocked request is resumed via `POST /requests/:id/resume`.
 */
@Controller('sod/exceptions')
export class SodExceptionController {
  constructor(private readonly sod: SodService) {}

  /** Self-service: the signed-in user requests an exception to a rule that blocks them. */
  @Post()
  request(@Body() dto: RequestSodExceptionDto, @Req() req: Request) {
    const me = actorOf(req);
    return this.sod.requestException(me, dto.ruleId, dto.justification, me);
  }

  /** Admin/auditor view of exceptions, optionally filtered to one user. */
  @AdminOnly()
  @Get()
  list(@Query('userId') userId?: string) {
    return this.sod.listExceptions(userId);
  }

  /** A designated approver decides a pending exception (four-eyes enforced server-side). */
  @AdminOnly()
  @Post(':id/decide')
  decide(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DecideSodExceptionDto, @Req() req: Request) {
    return this.sod.decideException(id, actorOf(req), dto.approved, actorOf(req));
  }
}
