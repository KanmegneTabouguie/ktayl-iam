import { Controller, Get, Param, ParseUUIDPipe, Query, Req, Res } from '@nestjs/common';
import type { Request as ExpressRequest, Response } from 'express';
import type { AuthUser } from '../auth/oidc.strategy.js';
import { AccessService } from './access.service.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';
import { paginate, parsePage } from '../common/pagination.js';
import { Deprecated } from '../common/deprecation.decorator.js';

/**
 * The access-visibility + audit API. The **who-has-what + audit** evidence views (S006) are
 * **admin/auditor-only** (`@AdminOnly()` per method, threat T7). The ADR-017 **`GET /access/me`** is
 * **self-service** — any authenticated user, their OWN access only (the matricule comes from the session,
 * never the path). Read-only throughout — grants only ever change via request → four-eyes.
 */
@Controller('access')
export class AccessController {
  constructor(private readonly access: AccessService) {}

  /** ADR-017 — the signed-in user's complete access picture (governed grants + birthright/direct groups). */
  @Get('me')
  me(@Req() req: ExpressRequest) {
    const matricule = (req.user as AuthUser | undefined)?.username ?? 'unknown';
    return this.access.forUserComplete(matricule);
  }

  @AdminOnly()
  @Get('users/:matricule')
  forUser(@Param('matricule') matricule: string) {
    return this.access.forUser(matricule);
  }

  @AdminOnly()
  @Get('applications/:id')
  forApplication(@Param('id', ParseUUIDPipe) id: string) {
    return this.access.forApplication(id);
  }

  /**
   * ADR-027 — **DEPRECATED** (worked example of the API deprecation policy). The full cross-join
   * who-has-what matrix is unbounded and does not scale; use the per-entity successors instead:
   * `GET /access/users/:matricule` (one user) or `GET /access/applications/:id` (one app). Still responds
   * until its sunset date; emits RFC 8594 `Deprecation` / `Sunset` / `Link` headers.
   */
  @Deprecated({
    since: '2026-12-12',
    sunset: '2027-06-30',
    successor: '/api/access/users/:matricule',
    policy: 'https://andrelair-platform.github.io/ktayl-iam/docs/02-architecture/api-lifecycle',
  })
  @AdminOnly()
  @Get('matrix')
  matrix() {
    return this.access.matrix();
  }

  /** The audit trail — **paginated** (unbounded list). Returns `{ data, page, limit, total, links }`. */
  @AdminOnly()
  @Get('audit')
  async audit(
    @Query('entityType') entityType?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const p = parsePage(page, limit);
    const { rows, total } = await this.access.listAudit(entityType, p.skip, p.limit);
    const qs = entityType ? `entityType=${encodeURIComponent(entityType)}&` : '';
    return paginate(rows, total, p, (pg) => `/api/access/audit?${qs}page=${pg}&limit=${p.limit}`);
  }

  @AdminOnly()
  @Get('audit/export')
  async exportAudit(@Query('format') format: string | undefined, @Res() res: Response) {
    const fmt = format === 'csv' ? 'csv' : 'json';
    const out = await this.access.exportAudit(fmt);
    res
      .status(200)
      .setHeader('Content-Type', out.contentType)
      .setHeader('Content-Disposition', `attachment; filename="${out.filename}"`)
      .send(out.body);
  }
}
