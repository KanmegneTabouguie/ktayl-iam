import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, MoreThan, Repository } from 'typeorm';
import { SodRule, type SodSeverity } from './entities/sod-rule.entity.js';
import { SodException } from './entities/sod-exception.entity.js';
import { Role } from '../catalog/entities/role.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { AuditService } from '../catalog/audit.service.js';
import type { AppConfig } from '../config/configuration.js';

/** A detected SoD conflict: the `rule` breached + the role the user already holds. */
export interface SodConflict {
  rule: SodRule;
  heldRoleId: string;
}

/** A standing SoD violation found by the scan: a user who already holds both roles of an active rule. */
export interface SodViolation {
  userId: string;
  rule: SodRule;
}

export interface CreateSodRuleInput {
  roleAId: string;
  roleBId: string;
  severity: SodSeverity;
  rationale: string;
}

/**
 * IGA-05 / S044 (ADR-021) — the Segregation-of-Duties **rule catalog** (toxic role pairs). Owns the rule
 * CRUD: create a normalised pair (order-independent, both roles must exist, no self-pair, no duplicate),
 * list, and **retire/reactivate** via `active` (never hard-delete, T26). The grant-time check (S045), the
 * exception workflow (S046) and the standing scan (S047) consume these rules.
 */
@Injectable()
export class SodService {
  private readonly log = new Logger(SodService.name);
  private readonly exceptionWindowDays: number;

  // eslint-disable-next-line max-params -- NestJS DI constructor (injected dependencies)
  constructor(
    @InjectRepository(SodRule)
    private readonly rules: Repository<SodRule>,
    @InjectRepository(Role)
    private readonly roles: Repository<Role>,
    @InjectRepository(Assignment)
    private readonly assignments: Repository<Assignment>,
    @InjectRepository(SodException)
    private readonly exceptions: Repository<SodException>,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.exceptionWindowDays = config.get<AppConfig['sod']>('sod')!.exceptionWindowDays;
  }

  /** Normalise a pair so A⊗B and B⊗A map to the same stored rule (`a <= b` by uuid string). */
  private normalise(x: string, y: string): { a: string; b: string } {
    return x <= y ? { a: x, b: y } : { a: y, b: x };
  }

  /** Define a toxic role pair. Rejects a self-pair (400), an unknown role (404) and a duplicate pair (409). */
  async create(input: CreateSodRuleInput, actor: string): Promise<SodRule> {
    if (input.roleAId === input.roleBId) {
      throw new BadRequestException('a SoD rule must pair two DIFFERENT roles');
    }
    const { a, b } = this.normalise(input.roleAId, input.roleBId);
    const found = await this.roles.find({ where: [{ id: a }, { id: b }] });
    if (found.length < 2) throw new NotFoundException('one or both roles do not exist');
    if (await this.rules.exists({ where: { roleAId: a, roleBId: b } })) {
      throw new ConflictException('a SoD rule already exists for this role pair (retire/reactivate it instead)');
    }
    const rule = await this.rules.save(
      this.rules.create({ roleAId: a, roleBId: b, severity: input.severity, rationale: input.rationale, active: true }),
    );
    await this.audit.record({ actor, action: 'sod_rule.created', entityType: 'sod_rule', entityId: rule.id, detail: {
      roleAId: a,
      roleBId: b,
      severity: input.severity,
    } });
    return rule;
  }

  /**
   * S045 — the active SoD rules that granting `newRoleId` to `userId` would **breach**, i.e. where the user
   * already holds the *other* role of the pair (an active assignment). Empty = no conflict. The caller (the
   * grant workflow) blocks fail-closed on any conflict not covered by an in-force exception (S046).
   */
  async conflictsFor(userId: string, newRoleId: string): Promise<SodConflict[]> {
    const rules = await this.rules.find({
      where: [
        { roleAId: newRoleId, active: true },
        { roleBId: newRoleId, active: true },
      ],
    });
    if (!rules.length) return [];
    const held = new Set(
      (await this.assignments.find({ where: { userId, status: 'active' } })).map((a) => a.roleId),
    );
    const conflicts: SodConflict[] = [];
    for (const rule of rules) {
      const otherRoleId = rule.roleAId === newRoleId ? rule.roleBId : rule.roleAId;
      // A conflict covered by an in-force exception (S046) is suppressed — the grant may proceed.
      if (held.has(otherRoleId) && !(await this.hasInForceException(userId, rule.id))) {
        conflicts.push({ rule, heldRoleId: otherRoleId });
      }
    }
    return conflicts;
  }

  /** True iff an **in-force** exception (`active` + not past `expires_at`) covers this user + rule (S046). */
  hasInForceException(userId: string, ruleId: string): Promise<boolean> {
    return this.exceptions.exists({
      where: { userId, ruleId, status: 'active', expiresAt: MoreThan(new Date()) },
    });
  }

  /** S046 — request a governed exception for a user + rule (mandatory justification). Pending until decided. */
  async requestException(userId: string, ruleId: string, justification: string, actor: string): Promise<SodException> {
    const rule = await this.rules.findOne({ where: { id: ruleId } });
    if (!rule || !rule.active) throw new NotFoundException(`active SoD rule ${ruleId} not found`);
    const dup = await this.exceptions.exists({
      where: [{ userId, ruleId, status: 'pending' }, { userId, ruleId, status: 'active' }],
    });
    if (dup) throw new ConflictException('an exception is already pending or active for this user and rule');
    const exc = await this.exceptions.save(
      this.exceptions.create({ userId, ruleId, justification, requestedBy: actor, status: 'pending' }),
    );
    await this.audit.record({ actor, action: 'sod_exception.requested', entityType: 'sod_exception', entityId: exc.id, detail: {
      userId,
      ruleId,
    } });
    return exc;
  }

  /**
   * S046 — decide a pending exception. **Four-eyes: the approver must not be the user** (no self-approval,
   * SEC-SOD2/T23). On approval it becomes **in force** for `exceptionWindowDays` (time-boxed, SEC-SOD3); a
   * denial closes it. The blocked grant is resumed separately (workflow), now that the conflict is covered.
   */
  async decideException(exceptionId: string, approver: string, approved: boolean, actor: string): Promise<SodException> {
    const exc = await this.exceptions.findOne({ where: { id: exceptionId } });
    if (!exc) throw new NotFoundException(`SoD exception ${exceptionId} not found`);
    if (exc.status !== 'pending') throw new ConflictException(`exception is already ${exc.status}`);
    if (approver === exc.userId) {
      throw new ForbiddenException('no self-approval of a SoD exception (four-eyes, SEC-SOD2)');
    }
    exc.approvedBy = approver;
    if (!approved) {
      exc.status = 'denied';
      await this.exceptions.save(exc);
      await this.audit.record({ actor, action: 'sod_exception.denied', entityType: 'sod_exception', entityId: exc.id, detail: { by: approver } });
      return exc;
    }
    exc.status = 'active';
    exc.expiresAt = new Date(Date.now() + this.exceptionWindowDays * 24 * 60 * 60 * 1000);
    await this.exceptions.save(exc);
    await this.audit.record({ actor, action: 'sod_exception.approved', entityType: 'sod_exception', entityId: exc.id, detail: {
      by: approver,
      expiresAt: exc.expiresAt.toISOString(),
    } });
    return exc;
  }

  /** List exceptions (most recent first), optionally for one user. */
  listExceptions(userId?: string): Promise<SodException[]> {
    return this.exceptions.find({ where: userId ? { userId } : {}, order: { createdAt: 'DESC' } });
  }

  /**
   * S047 — expire in-force exceptions past their window (reuse of the ADR-014 scheduled-revocation pattern:
   * an accepted conflict is never permanent). Returns how many were expired. Idempotent.
   */
  async sweepExpiredExceptions(): Promise<number> {
    const overdue = await this.exceptions.find({
      where: { status: 'active', expiresAt: LessThan(new Date()) },
    });
    for (const e of overdue) {
      e.status = 'expired';
      await this.exceptions.save(e);
      await this.audit.record({ actor: 'system', action: 'sod_exception.expired', entityType: 'sod_exception', entityId: e.id, detail: {
        userId: e.userId,
        ruleId: e.ruleId,
      } });
    }
    return overdue.length;
  }

  /**
   * S047 — scan **all** active assignments for **standing violations**: a user who already holds **both**
   * roles of an active rule with **no in-force exception** (a toxic pair that slipped in out-of-band or
   * predates the rule). Detect + report only, **never auto-revoke** (removing the wrong side is worse).
   */
  async scanViolations(): Promise<SodViolation[]> {
    const rules = await this.rules.find({ where: { active: true } });
    if (!rules.length) return [];
    const active = await this.assignments.find({ where: { status: 'active' } });
    const byUser = new Map<string, Set<string>>();
    for (const a of active) {
      const set = byUser.get(a.userId) ?? byUser.set(a.userId, new Set()).get(a.userId)!;
      set.add(a.roleId);
    }
    const violations: SodViolation[] = [];
    for (const [userId, roles] of byUser) {
      for (const rule of rules) {
        if (
          roles.has(rule.roleAId) &&
          roles.has(rule.roleBId) &&
          !(await this.hasInForceException(userId, rule.id))
        ) {
          violations.push({ userId, rule });
        }
      }
    }
    return violations;
  }

  /**
   * S048 — the current SoD posture for the auditor: the standing **violations** + the in-force
   * **exceptions** (with expiry). The rule/conflict/exception/violation *events* are already append-only
   * audit rows in the existing audit export; this is the current-state snapshot.
   */
  async report(): Promise<{ violations: SodViolation[]; activeExceptions: SodException[] }> {
    const violations = await this.scanViolations();
    const activeExceptions = await this.exceptions.find({ where: { status: 'active' }, order: { expiresAt: 'ASC' } });
    return { violations, activeExceptions };
  }

  /** S047 — hourly SoD maintenance: expire overdue exceptions, then report standing violations (no auto-revoke). */
  @Cron(CronExpression.EVERY_HOUR, { name: 'iam-sod-maintenance' })
  async scheduledSodMaintenance(): Promise<void> {
    const expired = await this.sweepExpiredExceptions();
    if (expired) this.log.log(`SoD: expired ${expired} exception window(s)`);
    const violations = await this.scanViolations();
    if (violations.length) {
      this.log.warn(`SoD scan: ${violations.length} standing violation(s) detected (no in-force exception)`);
    }
  }

  /** All rules (most recent first); optionally only the active ones. */
  list(activeOnly = false): Promise<SodRule[]> {
    return this.rules.find({ where: activeOnly ? { active: true } : {}, order: { createdAt: 'DESC' } });
  }

  /** Retire (`active=false`) or reactivate (`active=true`) a rule — never a hard delete (history kept). */
  async setActive(id: string, active: boolean, actor: string): Promise<SodRule> {
    const rule = await this.rules.findOne({ where: { id } });
    if (!rule) throw new NotFoundException(`SoD rule ${id} not found`);
    if (rule.active !== active) {
      rule.active = active;
      await this.rules.save(rule);
      await this.audit.record({
        actor,
        action: active ? 'sod_rule.reactivated' : 'sod_rule.retired',
        entityType: 'sod_rule',
        entityId: rule.id,
        detail: { roleAId: rule.roleAId, roleBId: rule.roleBId },
      });
    }
    return rule;
  }
}
