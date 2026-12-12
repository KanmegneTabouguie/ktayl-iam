import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuditService } from '../catalog/audit.service.js';
import { Public } from '../auth/public.decorator.js';
import { WorkloadTokenGuard, type WorkloadPrincipal } from './workload-token.guard.js';
import { RequireScope } from './require-scope.decorator.js';
import { WorkloadContractsResponseDto } from './dto/workload-responses.dto.js';

/**
 * IGA-09 / S063 (ADR-020) — a minimal POLICY-PROTECTED resource that proves scope enforcement end-to-end.
 * `@Public()` bypasses the human-session guard (this plane is authenticated by the workload token, not a
 * cookie); `WorkloadTokenGuard` + `@RequireScope` then enforce the scoped token. An allowed call audits
 * `workload.action`; every denied path is audited by the guard (`workload.denied`).
 */
@ApiTags('workload')
@ApiBearerAuth('workload-token')
@Public()
@UseGuards(WorkloadTokenGuard)
@Controller('workload')
export class WorkloadResourceController {
  constructor(private readonly audit: AuditService) {}

  /** Demo protected resource — requires `contracts:read`. Maps to a real agent target later (n8n / dms). */
  @RequireScope('contracts:read')
  @Get('contracts')
  @ApiOkResponse({ type: WorkloadContractsResponseDto })
  async contracts(
    @Req() req: Request & { workload?: WorkloadPrincipal },
  ): Promise<WorkloadContractsResponseDto> {
    const w = req.workload!;
    await this.audit.record({
      actor: w.sub,
      action: 'workload.action',
      entityType: 'workload',
      entityId: w.sub,
      detail: { scope: 'contracts:read', resource: 'contracts' },
    });
    return {
      resource: 'contracts',
      scopedTo: w.scopes,
      contracts: [{ id: 'C-1', title: 'Demo contract (policy-enforced via scoped token)' }],
    };
  }
}
