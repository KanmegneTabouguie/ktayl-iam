import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServiceAccount } from '../service-accounts/entities/service-account.entity.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { WorkloadService } from './workload.service.js';
import { WorkloadTokenGuard } from './workload-token.guard.js';
import { OAuthController } from './oauth.controller.js';
import { WorkloadAdminController } from './workload-admin.controller.js';
import { WorkloadResourceController } from './workload-resource.controller.js';

/**
 * IGA-09 (ADR-020) — workload / AI-agent authorization. Owns the scoped-token issuance (client-credentials)
 * + the admin credential/policy governance on the IGA-06 service account. Depends on the ServiceAccount repo
 * + the audit (CatalogModule). Exported so the scope-enforcement guard (S063) can verify tokens.
 */
@Module({
  imports: [TypeOrmModule.forFeature([ServiceAccount]), CatalogModule],
  controllers: [OAuthController, WorkloadAdminController, WorkloadResourceController],
  providers: [WorkloadService, WorkloadTokenGuard],
  exports: [WorkloadService],
})
export class WorkloadModule {}
