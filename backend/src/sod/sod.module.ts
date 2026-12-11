import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SodRule } from './entities/sod-rule.entity.js';
import { SodException } from './entities/sod-exception.entity.js';
import { Role } from '../catalog/entities/role.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { SodService } from './sod.service.js';
import { SodController } from './sod.controller.js';
import { SodExceptionController } from './sod-exception.controller.js';
import { SodReportController } from './sod-report.controller.js';

/**
 * IGA-05 (ADR-021) — Segregation of Duties. S044 ships the rule catalog (toxic role pairs). Needs the
 * `SodRule` + `Role` repos (validate the pair's roles exist) and the audit (CatalogModule). Exported so the
 * grant-time check (S045), the exception workflow (S046) and the standing scan (S047) can consume the rules.
 */
@Module({
  imports: [TypeOrmModule.forFeature([SodRule, SodException, Role, Assignment]), CatalogModule],
  controllers: [SodController, SodExceptionController, SodReportController],
  providers: [SodService],
  exports: [SodService],
})
export class SodModule {}
