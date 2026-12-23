import { Controller, Get, Inject, Param } from '@nestjs/common';
import { DIRECTORY_PROVIDER, type DirectoryProvider } from './directory-provider.port.js';
import { HrClient } from './hr.client.js';
import { ManagerResolverService } from './manager-resolver.service.js';

/**
 * Directory + manager-resolution API (S003). Admin-only via the global session guard.
 * The two inputs the approval workflow needs: who exists (Authentik) and who each person's
 * manager is (Odoo HR, with a flagged fallback).
 */
@Controller('directory')
export class DirectoryController {
  constructor(
    @Inject(DIRECTORY_PROVIDER) private readonly authentik: DirectoryProvider,
    private readonly hr: HrClient,
    private readonly resolver: ManagerResolverService,
  ) {}

  /** Which upstreams are wired (ops visibility; the workflow degrades to fallback if HR is off). */
  @Get('status')
  status() {
    return { authentik: this.authentik.configured, hr: this.hr.configured };
  }

  @Get('users')
  users() {
    return this.authentik.listUsers();
  }

  @Get('groups')
  groups() {
    return this.authentik.listGroups();
  }

  /** Resolve approver #1 for a matricule (AC-2/3/4) — manager from HR, else flagged fallback. */
  @Get('manager/:matricule')
  manager(@Param('matricule') matricule: string) {
    return this.resolver.resolveManager(matricule);
  }
}
