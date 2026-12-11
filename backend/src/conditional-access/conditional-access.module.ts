import { Module } from '@nestjs/common';
import { DirectoryModule } from '../directory/directory.module.js';
import { ConditionalAccessService } from './conditional-access.service.js';

/**
 * IGA-08 (ADR-019) — Conditional Access. Depends on the Authentik client (DirectoryModule) for the
 * PolicyBinding mechanics; exported so the provisioning path (S039) can bind a tier's policy at provision.
 */
@Module({
  imports: [DirectoryModule],
  providers: [ConditionalAccessService],
  exports: [ConditionalAccessService],
})
export class ConditionalAccessModule {}
