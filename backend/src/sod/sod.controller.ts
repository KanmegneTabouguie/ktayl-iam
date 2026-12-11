import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { SodService } from './sod.service.js';
import { CreateSodRuleDto } from './dto/create-sod-rule.dto.js';
import { SetSodRuleActiveDto } from './dto/set-sod-rule-active.dto.js';
import type { AuthUser } from '../auth/oidc.strategy.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';

/** matricule of the signed-in user (the global AuthenticatedGuard guarantees a session). */
function actorOf(req: Request): string {
  return (req.user as AuthUser | undefined)?.username ?? 'unknown';
}

/**
 * IGA-05 / S044 (ADR-021) — admin API for the Segregation-of-Duties rule catalog. Admin-only: defining the
 * toxic-combination matrix is a governance action. Every change is audited by the service.
 */
@AdminOnly()
@Controller('sod/rules')
export class SodController {
  constructor(private readonly sod: SodService) {}

  /** Define a toxic role pair. */
  @Post()
  create(@Body() dto: CreateSodRuleDto, @Req() req: Request) {
    return this.sod.create(dto, actorOf(req));
  }

  /** List rules; `?active=true` restricts to the enforced ones. */
  @Get()
  list(@Query('active') active?: string) {
    return this.sod.list(active === 'true');
  }

  /** Retire or reactivate a rule (never a hard delete). */
  @Patch(':id')
  setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetSodRuleActiveDto,
    @Req() req: Request,
  ) {
    return this.sod.setActive(id, dto.active, actorOf(req));
  }
}
