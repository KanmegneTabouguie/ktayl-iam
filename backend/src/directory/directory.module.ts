import { Module } from '@nestjs/common';
import { AuthentikClient } from './authentik.client.js';
import { AuthentikDirectoryProvider } from './authentik-directory.provider.js';
import {
  CONDITIONAL_ACCESS_PROVIDER,
  DIRECTORY_PROVIDER,
} from './directory-provider.port.js';
import { HrClient } from './hr.client.js';
import { ManagerResolverService } from './manager-resolver.service.js';
import { DirectoryController } from './directory.controller.js';

/**
 * Directory + manager resolution (S003) — the two inputs for the dual-approval workflow:
 * the Authentik directory (users/groups, read-only) and Odoo HR (manager, with fallback).
 * Exports the resolver + clients so S004's workflow can consume them.
 *
 * IdP ports (ADR-030): the DIRECTORY_PROVIDER / CONDITIONAL_ACCESS_PROVIDER tokens are the
 * vendor-neutral seam the domain depends on; both resolve to AuthentikDirectoryProvider today
 * (a thin wrapper over AuthentikClient). A switch to Entra = a second adapter bound to the tokens.
 */
@Module({
  controllers: [DirectoryController],
  providers: [
    AuthentikClient,
    AuthentikDirectoryProvider,
    { provide: DIRECTORY_PROVIDER, useExisting: AuthentikDirectoryProvider },
    { provide: CONDITIONAL_ACCESS_PROVIDER, useExisting: AuthentikDirectoryProvider },
    HrClient,
    ManagerResolverService,
  ],
  exports: [
    AuthentikClient,
    DIRECTORY_PROVIDER,
    CONDITIONAL_ACCESS_PROVIDER,
    HrClient,
    ManagerResolverService,
  ],
})
export class DirectoryModule {}
