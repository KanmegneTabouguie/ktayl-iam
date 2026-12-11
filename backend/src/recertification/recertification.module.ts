import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Recertification } from './entities/recertification.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { RecertificationService } from './recertification.service.js';

/**
 * IGA-03 (ADR-022) — access recertification. S051 ships the scheduler (opens due review items). Needs the
 * `Recertification` + `Assignment` repos (the role owner is read via the Assignment->role relation) and the
 * audit (CatalogModule). Exported so the decision controller (S052) can consume the service.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Recertification, Assignment]), CatalogModule],
  providers: [RecertificationService],
  exports: [RecertificationService],
})
export class RecertificationModule {}
