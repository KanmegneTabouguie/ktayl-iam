import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { ConditionalAccessService } from './conditional-access.service.js';
import { ChangeTierDto } from './dto/change-tier.dto.js';
import type { AuthUser } from '../auth/oidc.strategy.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';

/** matricule of the signed-in user (the global AuthenticatedGuard guarantees a session). */
function actorOf(req: Request): string {
  return (req.user as AuthUser | undefined)?.username ?? 'unknown';
}

/**
 * IGA-08 / S043 (ADR-019) — Conditional Access governance + evidence. Admin changes an app's tier (audited +
 * atomic re-bind, SEC-C5) and the auditor reads the applied policy per app. The bind / re-bind / tier-change
 * EVENTS land in the append-only audit (already in the CSV/JSON audit export); this adds the current-state
 * snapshot.
 */
@Controller()
export class ConditionalAccessController {
  constructor(private readonly ca: ConditionalAccessService) {}

  /** Change an application's access tier → audited + re-bound to the new tier's policy (SEC-C5). */
  @AdminOnly()
  @Patch('applications/:id/tier')
  changeTier(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ChangeTierDto, @Req() req: Request) {
    return this.ca.changeTier(id, dto.tier, actorOf(req));
  }

  /** The applied Conditional-Access policy per application (evidence). `?format=csv` for a spreadsheet. */
  @AdminOnly()
  @Get('conditional-access/evidence')
  async evidence(@Query('format') format: string | undefined, @Res() res: Response): Promise<void> {
    const rows = await this.ca.policyEvidence();
    if (format === 'csv') {
      const header = 'application,tier,enforcement,bound';
      const body = rows
        .map((r) => `${JSON.stringify(r.application)},${r.tier},${r.enforcement},${r.bound}`)
        .join('\n');
      res
        .status(200)
        .setHeader('Content-Type', 'text/csv')
        .setHeader('Content-Disposition', 'attachment; filename="conditional-access-evidence.csv"')
        .send(`${header}\n${body}\n`);
      return;
    }
    res.status(200).json(rows);
  }

  /** S041 (SEC-C3) — active admin-group users with no enrolled MFA factor (read-only gap report for IT). */
  @AdminOnly()
  @Get('conditional-access/admin-mfa-gaps')
  adminMfaGaps() {
    return this.ca.adminMfaGaps();
  }
}
