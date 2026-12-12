import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { WorkloadService } from './workload.service.js';
import { AuditService } from '../catalog/audit.service.js';
import { REQUIRE_SCOPE_KEY } from './require-scope.decorator.js';

/** What the guard attaches to the request for the handler (the authenticated workload identity). */
export interface WorkloadPrincipal {
  sub: string;
  scopes: string[];
}

/**
 * IGA-09 / S063 (ADR-020) — enforces the workload token on a `@RequireScope(...)` endpoint. Verifies the
 * bearer (signature + expiry via WorkloadService), then checks the required scope is present. Default-deny:
 * no/invalid token → 401, valid-but-out-of-scope → 403; both are audited `workload.denied` (T36/T40). On
 * success it attaches the `WorkloadPrincipal` to the request and audits nothing (the handler audits the action).
 */
@Injectable()
export class WorkloadTokenGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly workload: WorkloadService,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string | undefined>(REQUIRE_SCOPE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const req = context.switchToHttp().getRequest<Request & { workload?: WorkloadPrincipal }>();
    const token = this.bearer(req);
    if (!token) {
      await this.deny(null, required, 'no_token');
      throw new UnauthorizedException('missing workload token');
    }
    const claims = this.workload.verify(token);
    if (!claims) {
      await this.deny(null, required, 'invalid_token');
      throw new UnauthorizedException('invalid or expired workload token');
    }
    const scopes = claims.scope.split(/\s+/).filter(Boolean);
    if (required && !scopes.includes(required)) {
      await this.deny(claims.sub, required, 'out_of_scope');
      throw new ForbiddenException(`insufficient_scope: requires '${required}'`);
    }
    req.workload = { sub: claims.sub, scopes };
    return true;
  }

  private bearer(req: Request): string | null {
    const h = req.headers.authorization ?? '';
    return h.startsWith('Bearer ') ? h.slice(7).trim() : null;
  }

  private async deny(sub: string | null, required: string | undefined, reason: string): Promise<void> {
    await this.audit.record({
      actor: sub ?? 'unknown',
      action: 'workload.denied',
      entityType: 'workload',
      entityId: sub ?? 'unknown',
      detail: { required: required ?? null, reason },
    });
  }
}
