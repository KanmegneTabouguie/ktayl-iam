import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { Role } from '../catalog/entities/role.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { AuditService } from '../catalog/audit.service.js';
import type { AppConfig } from '../config/configuration.js';

export interface ActivationPolicy {
  maxHours: number;
  requiresApproval: boolean;
  requiresMfa: boolean;
}

/**
 * Hard **structural** ceiling on a privileged activation window (hours). This is the compile-time bound
 * the DTO `@Max()` decorators enforce — a decorator argument is evaluated at class-load, so it cannot
 * read runtime config, hence a constant here. The org-tunable **operational** cap is
 * `config.pim.maxActivationHours` (env PIM_MAX_ACTIVATION_HOURS, default 24), applied at the service
 * layer and clamped to never exceed this bound. A JIT window is meant to be short.
 */
export const PIM_ABSOLUTE_MAX_HOURS = 24;

/**
 * IGA-07 / S031 (ADR-018) — PIM foundation. Two operations: flag a role **privileged/JIT** (with its
 * activation policy), and grant a user **eligibility** for such a role. Eligibility holds **no**
 * Authentik membership — this service deliberately does NOT depend on the sync engine, so an eligible
 * assignment can never be provisioned here. The activation that turns eligibility into a time-boxed
 * membership is S032+.
 */
@Injectable()
export class PimService {
  /** Org operational cap (env PIM_MAX_ACTIVATION_HOURS), clamped to the structural ceiling. */
  private readonly maxActivationHours: number;

  constructor(
    @InjectRepository(Role)
    private readonly roles: Repository<Role>,
    @InjectRepository(Assignment)
    private readonly assignments: Repository<Assignment>,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.maxActivationHours = Math.min(
      config.get<AppConfig['pim']>('pim')!.maxActivationHours,
      PIM_ABSOLUTE_MAX_HOURS,
    );
  }

  /** Flag a role privileged/JIT with its activation policy (max window, approval?, step-up MFA?). */
  async markRolePrivileged(roleId: string, policy: ActivationPolicy, actor: string): Promise<Role> {
    const role = await this.roles.findOne({ where: { id: roleId }, relations: { application: true } });
    if (!role) throw new NotFoundException(`role ${roleId} not found`);
    if (!Number.isInteger(policy.maxHours) || policy.maxHours < 1 || policy.maxHours > this.maxActivationHours) {
      throw new BadRequestException(`activation max hours must be an integer between 1 and ${this.maxActivationHours}`);
    }
    role.privileged = true;
    role.activationMaxHours = policy.maxHours;
    role.activationRequiresApproval = policy.requiresApproval;
    role.activationRequiresMfa = policy.requiresMfa;
    await this.roles.save(role);
    await this.audit.record({ actor, action: 'role.marked_privileged', entityType: 'role', entityId: role.id, detail: {
      application: role.application.name,
      role: role.name,
      maxHours: policy.maxHours,
      requiresApproval: policy.requiresApproval,
      requiresMfa: policy.requiresMfa,
    } });
    return role;
  }

  /**
   * Grant a user **eligibility** for a privileged role — creates an `eligible` assignment that holds
   * **no** Authentik membership (nothing is provisioned). Only valid for a privileged role (a normal
   * role uses request → dual-approval → active). Idempotent: a `revoked` row is reused as eligible; an
   * already `active`/`eligible` assignment is rejected.
   */
  async grantEligibility(userId: string, roleId: string, actor: string): Promise<Assignment> {
    const role = await this.roles.findOne({ where: { id: roleId } });
    if (!role) throw new NotFoundException(`role ${roleId} not found`);
    if (!role.privileged) {
      throw new BadRequestException('eligibility is only for privileged/JIT roles; a normal role uses request -> dual approval');
    }
    const existing = await this.assignments.findOne({ where: { userId, roleId } });
    if (existing && existing.status !== 'revoked') {
      throw new ConflictException(`user already has a ${existing.status} assignment for this role`);
    }
    const row = existing ?? this.assignments.create({ userId, roleId });
    row.status = 'eligible';
    row.grantedBy = actor;
    row.revokedBy = null;
    row.revokedAt = null;
    row.syncedAt = null; // eligible holds no membership → never synced
    row.lastSyncError = null;
    const saved = await this.assignments.save(row);
    await this.audit.record({ actor, action: 'eligibility.granted', entityType: 'assignment', entityId: saved.id, detail: {
      user: userId,
      roleId,
    } });
    return saved; // NB: no sync.provision — eligibility is standing-access-free by construction
  }
}
