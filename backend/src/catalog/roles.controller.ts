import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CatalogService } from './catalog.service.js';

/**
 * ADR-026 — role search. Lets a user find a role by its **code** / name (and filter by **scope/country** or
 * application) to then request it. Open to any authenticated user (like browsing the catalog), read-only.
 */
@ApiTags('roles')
@Controller('roles')
export class RolesController {
  constructor(private readonly catalog: CatalogService) {}

  /** Search roles: `?q=` (code/name), `?app=` (application name), `?scope=` (country/BU), `?access=` (read|write). */
  @Get()
  search(
    @Query('q') q?: string,
    @Query('app') app?: string,
    @Query('scope') scope?: string,
    @Query('access') access?: string,
  ) {
    return this.catalog.searchRoles({ q, app, scope, access });
  }
}
