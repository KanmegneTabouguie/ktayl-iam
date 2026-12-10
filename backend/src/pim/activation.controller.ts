import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { ActivationService } from './activation.service.js';
import { ActivateDto } from './dto/activate.dto.js';
import type { AuthUser } from '../auth/oidc.strategy.js';

/** matricule of the signed-in user (the global AuthenticatedGuard guarantees a session). */
function actorOf(req: Request): string {
  return (req.user as AuthUser | undefined)?.username ?? 'unknown';
}

/**
 * IGA-07 / S032 — self-service PIM activation. An eligible user activates a privileged role for a
 * bounded window and sees their own activations. NOT admin-only: the activator is always the signed-in
 * user (eligibility is enforced server-side), the same shape as `/me` self-service.
 */
@Controller('pim/activations')
export class ActivationController {
  constructor(private readonly activation: ActivationService) {}

  @Post()
  activate(@Body() dto: ActivateDto, @Req() req: Request) {
    return this.activation.activate(actorOf(req), dto.roleId, dto.reason, dto.hours);
  }

  @Get('me')
  mine(@Req() req: Request) {
    return this.activation.listMine(actorOf(req));
  }

  @Post(':id/deactivate')
  deactivate(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.activation.deactivate(actorOf(req), id);
  }
}
