import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Application } from '../catalog/entities/application.entity.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { DirectoryModule } from '../directory/directory.module.js';
import { ConditionalAccessService } from './conditional-access.service.js';
import { ConditionalAccessController } from './conditional-access.controller.js';

/**
 * IGA-08 (ADR-019) — Conditional Access. Depends on the Authentik client (DirectoryModule) for the
 * PolicyBinding mechanics, the Application repo (binding drift reconcile + the stored `authentik_policy_ref`),
 * and the audit (CatalogModule) for drift evidence. Exported so the provisioning path (S039) can bind a
 * tier's policy at provision. The controller (S043) exposes tier-change governance + the policy evidence.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Application]), CatalogModule, DirectoryModule],
  controllers: [ConditionalAccessController],
  providers: [ConditionalAccessService],
  exports: [ConditionalAccessService],
})
export class ConditionalAccessModule {}
