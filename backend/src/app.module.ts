import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DeprecationInterceptor } from './common/deprecation.interceptor.js';
import { loadConfig, validateEnv } from './config/configuration.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthModule } from './health/health.module.js';
import { AuthModule } from './auth/auth.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { DirectoryModule } from './directory/directory.module.js';
import { SyncModule } from './sync/sync.module.js';
import { WorkflowModule } from './workflow/workflow.module.js';
import { AccessModule } from './access/access.module.js';
import { LifecycleModule } from './lifecycle/lifecycle.module.js';
import { ServiceAccountsModule } from './service-accounts/service-accounts.module.js';
import { ExternalCollaboratorsModule } from './external-collaborators/external-collaborators.module.js';
import { PimModule } from './pim/pim.module.js';
import { ConditionalAccessModule } from './conditional-access/conditional-access.module.js';
import { SodModule } from './sod/sod.module.js';
import { RecertificationModule } from './recertification/recertification.module.js';
import { WorkloadModule } from './workload/workload.module.js';
import { MetricsModule } from './metrics/metrics.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [loadConfig],
      validate: validateEnv,
    }),
    ScheduleModule.forRoot(), // drives the S005 hourly reconcile cron
    // Rate limiting (DDoS/abuse protection): 120 req/min per IP by default; tighter caps on the auth +
    // token endpoints via @Throttle. Enforced globally by the ThrottlerGuard below.
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
    DatabaseModule,
    HealthModule,
    AuthModule,
    CatalogModule,
    DirectoryModule,
    SyncModule, // S005 — Authentik sync engine
    WorkflowModule, // S004 — dual-approval workflow
    AccessModule, // S006 — who-has-what + audit
    LifecycleModule, // S015/S016 — HR Joiner intake + workspace provisioning
    ServiceAccountsModule, // IGA-06/S021 — governed service/technical-account provisioning
    ExternalCollaboratorsModule, // IGA-07/S025 — governed external-collaborator identities
    PimModule, // IGA-07/S031 — PIM: privileged/JIT role flags + eligibility
    ConditionalAccessModule, // IGA-08/S038 — Conditional Access: tier→Authentik policy binding
    SodModule, // IGA-05/S044 — Segregation of Duties: toxic role-pair rule catalog
    RecertificationModule, // IGA-03/S051 — access recertification scheduler
    WorkloadModule, // IGA-09/S062 — workload/AI-agent authz: scoped client-credentials token
    MetricsModule, // OBS-1 — Prometheus /api/metrics + HTTP timing interceptor
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: ThrottlerGuard }, // global rate limiting (runs before the auth guards)
    { provide: APP_INTERCEPTOR, useClass: DeprecationInterceptor }, // ADR-027 — RFC 8594 Sunset/Deprecation headers
  ],
})
export class AppModule {}
