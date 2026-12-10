import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Role } from '../catalog/entities/role.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { SyncModule } from '../sync/sync.module.js';
import { Activation } from './entities/activation.entity.js';
import { PimService } from './pim.service.js';
import { PimController } from './pim.controller.js';
import { ActivationService } from './activation.service.js';
import { ActivationController } from './activation.controller.js';

/**
 * IGA-07 — Privileged Identity Management (PIM / JIT). S031 = the foundation (privileged-role flags +
 * eligibility, no sync); S032 = activation (a bounded window provisioned via the S005 sync). Imports
 * CatalogModule (AuditService) + SyncModule (provisioning for activation). PimService stays sync-free —
 * only ActivationService provisions.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Role, Assignment, Activation]), CatalogModule, SyncModule],
  controllers: [PimController, ActivationController],
  providers: [PimService, ActivationService],
  exports: [PimService, ActivationService],
})
export class PimModule {}
