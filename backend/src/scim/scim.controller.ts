import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { ScimService } from './scim.service.js';
import { UpdateScimConnectorDto } from './dto/update-scim-connector.dto.js';
import type { AuthUser } from '../auth/oidc.strategy.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';

/** matricule of the signed-in user (the global AuthenticatedGuard guarantees a session). */
function actorOf(req: Request): string {
  return (req.user as AuthUser | undefined)?.username ?? 'unknown';
}

/**
 * IGA-04 / S060 (ADR-023) — admin API for the outbound SCIM connectors + provisioning evidence. Admin-only:
 * enabling SCIM on an app and reading who is provisioned where are governance actions. The per-app bearer
 * token is never exposed/accepted here — it stays config/secret (T33).
 */
@AdminOnly()
@Controller('scim')
export class ScimController {
  constructor(private readonly scim: ScimService) {}

  /** Every app with its SCIM connector config + whether a token is actually wired. */
  @Get('apps')
  apps() {
    return this.scim.listApps();
  }

  /** Enable/disable SCIM on an app + set its base URL. */
  @Patch('apps/:id')
  setConnector(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateScimConnectorDto,
    @Req() req: Request,
  ) {
    return this.scim.setConnector(id, dto, actorOf(req));
  }

  /** The provisioning status / evidence view (every scim_link + its app). */
  @Get('links')
  links() {
    return this.scim.listLinks();
  }

  /** Trigger a reconcile pass on demand (returns the per-app report). */
  @Post('reconcile')
  reconcile() {
    return this.scim.reconcileScim();
  }
}
