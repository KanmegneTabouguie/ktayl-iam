import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Application } from './entities/application.entity.js';
import { Role } from './entities/role.entity.js';
import { AuditService } from './audit.service.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { CreateRoleDto } from './dto/create-role.dto.js';
import { roleCode, deriveAccessLevel } from './role-naming.js';

/**
 * The application/role catalog — the SOURCE OF TRUTH for what apps exist, what roles they
 * have, and who owns each role. Enforces the S002 invariants (unique names, owner required)
 * and writes an audit row on every mutation.
 */
@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(Application)
    private readonly apps: Repository<Application>,
    @InjectRepository(Role)
    private readonly roles: Repository<Role>,
    private readonly audit: AuditService,
  ) {}

  listApplications(): Promise<Application[]> {
    return this.apps.find({ relations: { roles: true }, order: { name: 'ASC' } });
  }

  async getApplication(id: string): Promise<Application> {
    const app = await this.apps.findOne({ where: { id }, relations: { roles: true } });
    if (!app) throw new NotFoundException(`application ${id} not found`);
    return app;
  }

  async createApplication(dto: CreateApplicationDto, actor: string): Promise<Application> {
    if (await this.apps.exists({ where: { name: dto.name } })) {
      throw new ConflictException(`an application named "${dto.name}" already exists`);
    }
    const app = await this.apps.save(
      this.apps.create({
        name: dto.name,
        tier: dto.tier,
        authentikAppRef: dto.authentikAppRef,
        description: dto.description ?? null,
      }),
    );
    await this.audit.record({ actor: actor, action: 'application.created', entityType: 'application', entityId: app.id, detail: {
      name: app.name,
      tier: app.tier,
    } });
    return app;
  }

  async addRole(applicationId: string, dto: CreateRoleDto, actor: string): Promise<Role> {
    const app = await this.getApplication(applicationId);
    // AC-4 (defence-in-depth beyond the DTO + NOT NULL column): never a role without an owner.
    if (!dto.owner?.trim()) {
      throw new BadRequestException('a role must have an owner (the second approver) before it can be requested');
    }
    if (await this.roles.exists({ where: { applicationId: app.id, name: dto.name } })) {
      throw new ConflictException(`application "${app.name}" already has a role named "${dto.name}"`);
    }
    // ADR-026/029 — scope + access level (read/write) + the standardized business code (unique) that
    // encodes both: ktayl-<scope>-<app>-<role>-<r|w>. Access defaults from the role name when not given.
    const scope = (dto.scope ?? 'global').toLowerCase();
    const accessLevel = dto.accessLevel ?? deriveAccessLevel(dto.name);
    const code = roleCode(scope, app.authentikAppRef || app.name, dto.name, accessLevel);
    if (await this.roles.exists({ where: { code } })) {
      throw new ConflictException(`a role with code "${code}" already exists (scope + app + name collision)`);
    }
    const role = await this.roles.save(
      this.roles.create({
        applicationId: app.id,
        name: dto.name,
        code,
        scope,
        accessLevel,
        owner: dto.owner.trim(),
        authentikGroupRef: dto.authentikGroupRef,
        description: dto.description ?? null,
      }),
    );
    await this.audit.record({ actor: actor, action: 'role.created', entityType: 'role', entityId: role.id, detail: {
      application: app.name,
      role: role.name,
      code: role.code,
      scope: role.scope,
      accessLevel: role.accessLevel,
      owner: role.owner,
      authentikGroupRef: role.authentikGroupRef,
    } });
    return role;
  }

  listRoles(applicationId: string): Promise<Role[]> {
    return this.roles.find({ where: { applicationId }, order: { name: 'ASC' } });
  }

  /** ADR-026 — find a role by its unique business code (for request-by-code). Null if unknown. */
  findRoleByCode(code: string): Promise<Role | null> {
    return this.roles.findOne({ where: { code }, relations: { application: true } });
  }

  /**
   * ADR-026 — search roles by free text (code/name, ILIKE), application (name) and/or scope (country/BU).
   * Returns a lightweight projection usable to pick a role to request.
   */
  async searchRoles(opts: { q?: string; app?: string; scope?: string; access?: string }): Promise<
    {
      id: string;
      code: string | null;
      name: string;
      scope: string;
      accessLevel: 'read' | 'write';
      application: string;
      privileged: boolean;
    }[]
  > {
    const qb = this.roles
      .createQueryBuilder('r')
      .innerJoinAndSelect('r.application', 'a')
      .orderBy('a.name', 'ASC')
      .addOrderBy('r.name', 'ASC')
      .take(200);
    if (opts.q) qb.andWhere('(r.code ILIKE :q OR r.name ILIKE :q)', { q: `%${opts.q}%` });
    if (opts.app) qb.andWhere('a.name ILIKE :app', { app: `%${opts.app}%` });
    if (opts.scope) qb.andWhere('r.scope = :scope', { scope: opts.scope.toLowerCase() });
    if (opts.access === 'read' || opts.access === 'write') {
      qb.andWhere('r.accessLevel = :access', { access: opts.access });
    }
    const rows = await qb.getMany();
    return rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      scope: r.scope,
      accessLevel: r.accessLevel,
      application: r.application.name,
      privileged: r.privileged,
    }));
  }
}
