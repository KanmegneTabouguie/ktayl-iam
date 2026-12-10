import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Role } from '../catalog/entities/role.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { PimService } from './pim.service.js';
import { PimController } from './pim.controller.js';

/**
 * IGA-07 — Privileged Identity Management (PIM / JIT). S031 is the foundation (privileged-role flags
 * + eligibility); S032+ add activation. Imports CatalogModule for the AuditService; owns the Role +
 * Assignment repos it mutates. Deliberately does NOT import SyncModule — eligibility provisions nothing.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Role, Assignment]), CatalogModule],
  controllers: [PimController],
  providers: [PimService],
  exports: [PimService],
})
export class PimModule {}
