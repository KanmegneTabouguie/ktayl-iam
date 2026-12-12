import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Application } from '../catalog/entities/application.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { ScimClient } from './scim.client.js';
import { ScimService } from './scim.service.js';
import { ScimController } from './scim.controller.js';
import { ScimLink } from './entities/scim-link.entity.js';

/**
 * IGA-04 (ADR-023) — outbound SCIM 2.0 provisioning. Owns the `scim_link` connector state + the SCIM client,
 * and the fan-out that runs alongside the Authentik-group provisioning. Depends on the Application + Assignment
 * repos (the membership-driven decision) and the audit (CatalogModule). Exported so the sync engine (S005)
 * can fan out on provision/revoke. Does NOT import SyncModule → no DI cycle (SyncModule imports this).
 */
@Module({
  imports: [TypeOrmModule.forFeature([ScimLink, Application, Assignment]), CatalogModule],
  controllers: [ScimController],
  providers: [ScimClient, ScimService],
  exports: [ScimService],
})
export class ScimModule {}
