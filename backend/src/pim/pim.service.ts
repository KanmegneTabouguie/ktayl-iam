import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../catalog/entities/role.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { AuditService } from '../catalog/audit.service.js';

export interface ActivationPolicy {
  maxHours: number;
  requiresApproval: boolean;
  requiresMfa: boolean;
}

/** The hard bound on a privileged activation window (hours). A JIT window is meant to be short. */
export const MAX_ACTIVATION_HOURS = 24;

/**
 * IGA-07 / S031 (ADR-018) — PIM foundation. Two operations: flag a role **privileged/JIT** (with its
 * activation policy), and grant a user **eligibility** for such a role. Eligibility holds **no**
 * Authentik membership — this service deliberately does NOT depend on the sync engine, so an eligible
 * assignment can never be provisioned here. The activation that turns eligibility into a time-boxed
 * membership is S032+.
 */
@Injectable()
export class PimService {
  constructor(
    @InjectRepository(Role)
    private readonly roles: Repository<Role>,
    @InjectRepository(Assignment)
    private readonly assignments: Repository<Assignment>,
    private readonly audit: AuditService,
  ) {}

  /** Flag a role privileged/JIT with its activation policy (max window, approval?, step-up MFA?). */
  async markRolePrivileged(roleId: string, policy: ActivationPolicy, actor: string): Promise<Role> {
    const role = await this.roles.findOne({ where: { id: roleId }, relations: { application: true } });
    if (!role) throw new NotFoundException(`role ${roleId} not found`);
    if (!Number.isInteger(policy.maxHours) || policy.maxHours < 1 || policy.maxHours > MAX_ACTIVATION_HOURS) {
      throw new BadRequestException(`activation max hours must be an integer between 1 and ${MAX_ACTIVATION_HOURS}`);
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
