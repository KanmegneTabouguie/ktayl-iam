import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Recertification } from './entities/recertification.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { SyncModule } from '../sync/sync.module.js';
import { RecertificationService } from './recertification.service.js';
import { RecertificationController } from './recertification.controller.js';

/**
 * IGA-03 (ADR-022) — access recertification. Scheduler (S051) + reviewer decisions (S052). Needs the
 * `Recertification` + `Assignment` repos (role owner via the Assignment->role relation), the audit
 * (CatalogModule) and the Authentik revoke (SyncModule). Exported for reuse.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Recertification, Assignment]), CatalogModule, SyncModule],
  controllers: [RecertificationController],
  providers: [RecertificationService],
  exports: [RecertificationService],
})
export class RecertificationModule {}
