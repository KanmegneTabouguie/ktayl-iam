import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, Repository } from 'typeorm';
import type { AppConfig } from '../config/configuration.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { Role } from '../catalog/entities/role.entity.js';
import { AuditService } from '../catalog/audit.service.js';
import { SyncService } from '../sync/sync.service.js';
import { Activation } from './entities/activation.entity.js';

const HOUR_MS = 3_600_000;

/** IGA-08/S042 — the OIDC auth context used to verify a FRESH step-up MFA (from the signed-in session). */
export interface StepUpContext {
  authTime?: number; // OIDC `auth_time` (epoch seconds)
  amr?: string[]; // OIDC authentication methods
}

/**
 * IGA-07 / S032 (ADR-018) — the core PIM control: an **eligible** user **activates** a privileged role
 * for a **bounded window** (mandatory reason, `hours ≤ the role's max`). A non-gated role provisions the
 * Authentik group immediately (reuse S005) and sets the window; a gated role (approval/MFA) stays
 * `pending` until S033 completes it. Expiry is enforced by the S034 sweep.
 */
@Injectable()
export class ActivationService {
  private readonly log = new Logger(ActivationService.name);
  private readonly backupApprover: string;
  private readonly stepUpMaxAgeSeconds: number;
  private readonly stepUpMethods: Set<string>;

  // eslint-disable-next-line max-params -- NestJS DI constructor (injected dependencies)
  constructor(
    @InjectRepository(Activation)
    private readonly activations: Repository<Activation>,
    @InjectRepository(Assignment)
    private readonly assignments: Repository<Assignment>,
    private readonly sync: SyncService,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.backupApprover = config.get<AppConfig['directory']>('directory')!.fallbackApprover;
    const pim = config.get<AppConfig['pim']>('pim')!;
    this.stepUpMaxAgeSeconds = pim.stepUpMaxAgeSeconds;
    this.stepUpMethods = new Set(pim.stepUpMethods);
  }

  /**
   * Activate a privileged role the caller is **eligible** for. Server-enforced: eligibility (403),
   * `hours ≤ role.activationMaxHours` (422, SEC-P3), mandatory reason (422, SEC-P4), no double window.
   * A gated role (approval/MFA) stays `pending` (S033); a non-gated role opens the window + provisions.
   */
  async activate(actor: string, roleId: string, reason: string, hours: number): Promise<Activation> {
    const assignment = await this.requireEligible(actor, roleId);
    this.validateWindow(assignment.role, reason, hours);
    await this.requireNoOpenWindow(assignment.id);
    const gated = assignment.role.activationRequiresApproval || assignment.role.activationRequiresMfa;
    return gated
      ? this.openPending(assignment, actor, reason.trim(), hours)
      : this.openWindow(assignment, actor, reason.trim(), hours);
  }

  /** The caller's standing eligibility for a privileged role, or a 403/400. */
  private async requireEligible(actor: string, roleId: string): Promise<Assignment> {
    const assignment = await this.assignments.findOne({
      where: { userId: actor, roleId, status: 'eligible' },
      relations: { role: { application: true } },
    });
    if (!assignment) {
      throw new ForbiddenException('you are not eligible for this role (activation requires a standing eligibility)');
    }
    if (!assignment.role.privileged || assignment.role.activationMaxHours == null) {
      throw new BadRequestException('role is not privileged/JIT');
    }
    return assignment;
  }

  /** Server-side window validation — never trusts the client value (SEC-P3/P4). */
  private validateWindow(role: Role, reason: string, hours: number): void {
    const max = role.activationMaxHours as number;
    if (!Number.isInteger(hours) || hours < 1 || hours > max) {
      throw new UnprocessableEntityException(`activation hours must be an integer between 1 and ${max}`);
    }
    if (!reason?.trim()) {
      throw new UnprocessableEntityException('a reason is mandatory to activate a privileged role');
    }
  }

  /** One open window per eligibility (no stacking). */
  private async requireNoOpenWindow(assignmentId: string): Promise<void> {
    const open = await this.activations.findOne({ where: { assignmentId, status: In(['pending', 'active']) } });
    if (open) throw new ConflictException('an activation is already pending or active for this role');
  }

  /** Gated path (S033 completes the approval + step-up MFA). Nothing provisioned — fail-closed. */
  private async openPending(assignment: Assignment, actor: string, reason: string, hours: number): Promise<Activation> {
    const role = assignment.role;
    const pending = await this.activations.save(
      this.activations.create({ assignmentId: assignment.id, activatedBy: actor, reason, requestedHours: hours, status: 'pending' }),
    );
    await this.audit.record({ actor, action: 'activation.requested', entityType: 'activation', entityId: pending.id, detail: {
      role: `${role.application.name} / ${role.name}`,
      hours,
      requiresApproval: role.activationRequiresApproval,
      requiresMfa: role.activationRequiresMfa,
    } });
    return pending;
  }

  /** Non-gated happy path: create the activation then open the window immediately. */
  private async openWindow(assignment: Assignment, actor: string, reason: string, hours: number): Promise<Activation> {
    const activation = await this.activations.save(
      this.activations.create({ assignmentId: assignment.id, activatedBy: actor, reason, requestedHours: hours, status: 'pending' }),
    );
    activation.assignment = assignment;
    await this.openWindowFor(activation);
    return activation;
  }

  /**
   * Open (or resume-after-gate) a window for an activation: set `started/expires`, flip the assignment to
   * `active`, and provision the Authentik membership (reuse S005). Used by the happy path (S032) and by
   * S033 once the approval + step-up gates clear.
   */
  private async openWindowFor(activation: Activation): Promise<void> {
    const assignment = activation.assignment;
    const role = assignment.role;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + activation.requestedHours * HOUR_MS);
    activation.status = 'active';
    activation.startedAt = now;
    activation.expiresAt = expiresAt;
    await this.activations.save(activation);
    assignment.status = 'active';
    assignment.grantedBy = `pim:activation:${activation.activatedBy}`;
    assignment.syncedAt = null;
    await this.assignments.save(assignment);
    // best-effort provision (a failed sync leaves it pending-sync → reconcile heals it, AVL-3).
    await this.sync.provision(assignment).catch((e) => {
      this.log.warn(`activation ${activation.id}: provision failed (will reconcile): ${String(e)}`);
    });
    await this.audit.record({ actor: activation.activatedBy, action: 'activation.activated', entityType: 'activation', entityId: activation.id, detail: {
      role: `${role.application.name} / ${role.name}`,
      reason: activation.reason,
      hours: activation.requestedHours,
      expiresAt: expiresAt.toISOString(),
      approvedBy: activation.approvedBy ?? null,
    } });
  }

  /** Open the window if every required gate (approval, step-up MFA) is cleared; otherwise stay pending. */
  private async maybeOpen(activation: Activation): Promise<void> {
    const role = activation.assignment.role;
    if (role.activationRequiresApproval && !activation.approvedBy) return; // wait for the approval (SEC-P5)
    if (role.activationRequiresMfa && !activation.stepUpVerified) return; // wait for the step-up (ADR-019)
    await this.openWindowFor(activation);
  }

  /**
   * S033 — a designated approver decides a pending activation (ADR-007 four-eyes, no self-approval). On
   * approval the window opens once every gate clears (SEC-P5 fail-closed); a denial cancels it.
   */
  async approveActivation(approver: string, activationId: string, approved: boolean, comment?: string): Promise<Activation> {
    const activation = await this.loadPending(activationId);
    const role = activation.assignment.role;
    if (!role.activationRequiresApproval) throw new BadRequestException('this activation does not require approval');
    this.assertDesignatedApprover(activation, role, approver);
    if (!approved) {
      activation.status = 'cancelled';
      await this.activations.save(activation);
      await this.audit.record({ actor: approver, action: 'activation.denied', entityType: 'activation', entityId: activation.id, detail: { comment: comment ?? null } });
      return activation;
    }
    activation.approvedBy = approver;
    await this.activations.save(activation);
    await this.audit.record({ actor: approver, action: 'activation.approved', entityType: 'activation', entityId: activation.id, detail: { comment: comment ?? null } });
    await this.maybeOpen(activation);
    return activation;
  }

  /**
   * S042 (ADR-019 / IGA-08) — complete the step-up MFA for the caller's own pending activation, verifying a
   * **FRESH** Authentik authentication (recent `auth_time` + an MFA `amr`) before opening the window.
   * Fail-closed: a stale or non-MFA session is rejected (SEC-C4, T19) and nothing is provisioned.
   */
  async verifyStepUp(actor: string, activationId: string, auth: StepUpContext): Promise<Activation> {
    const activation = await this.loadPending(activationId);
    if (activation.activatedBy !== actor) throw new ForbiddenException('you can only complete step-up for your own activation');
    if (!this.isFreshStepUp(auth)) {
      throw new UnprocessableEntityException(
        'a fresh step-up MFA is required to activate this role — re-authenticate with MFA and retry (SEC-C4)',
      );
    }
    activation.stepUpVerified = true;
    await this.activations.save(activation);
    await this.audit.record({ actor, action: 'activation.stepup_verified', entityType: 'activation', entityId: activation.id, detail: {
      authTime: auth.authTime ?? null,
      amr: auth.amr ?? [],
    } });
    await this.maybeOpen(activation);
    return activation;
  }

  /** A step-up is fresh iff the OIDC auth is recent (≤ the configured window) AND used an accepted MFA method. */
  private isFreshStepUp(auth: StepUpContext): boolean {
    if (!auth.authTime) return false;
    const ageSeconds = Date.now() / 1000 - auth.authTime;
    if (ageSeconds < 0 || ageSeconds > this.stepUpMaxAgeSeconds) return false;
    return (auth.amr ?? []).some((m) => this.stepUpMethods.has(m.toLowerCase()));
  }

  /** Load a `pending` activation with its assignment + role, or throw. */
  private async loadPending(activationId: string): Promise<Activation> {
    const activation = await this.activations.findOne({
      where: { id: activationId },
      relations: { assignment: { role: { application: true } } },
    });
    if (!activation) throw new NotFoundException(`activation ${activationId} not found`);
    if (activation.status !== 'pending') throw new ConflictException(`activation is ${activation.status} and is no longer pending`);
    return activation;
  }

  /** The approver must be the role owner (or the backup when the owner is the activator) — never the activator. */
  private assertDesignatedApprover(activation: Activation, role: Role, approver: string): void {
    if (approver === activation.activatedBy) throw new ForbiddenException('no self-approval: you cannot approve your own activation');
    const expected = role.owner && role.owner !== activation.activatedBy ? role.owner : this.backupApprover;
    if (approver !== expected) throw new ForbiddenException('you are not the designated approver for this activation');
  }

  /**
   * S037 — the PIM who-has-what evidence (admin/auditor-only, T7). Every privileged-role holding with its
   * **state (eligible vs active)** and, for a live window, the **remaining time + reason + approver**.
   * The full lifecycle (activate/approve/expire/deactivate/drift) is in the append-only audit export.
   */
  async listAll(): Promise<Array<Record<string, unknown>>> {
    const holdings = (
      await this.assignments.find({ where: [{ status: 'eligible' }, { status: 'active' }], relations: { role: { application: true } } })
    ).filter((a) => a.role?.privileged);
    const liveByAssignment = new Map(
      (await this.activations.find({ where: { status: 'active' } })).map((a) => [a.assignmentId, a]),
    );
    const now = Date.now();
    return holdings.map((a) => {
      const live = liveByAssignment.get(a.id);
      return {
        user: a.userId,
        role: `${a.role.application.name} — ${a.role.name}`,
        state: a.status, // 'eligible' | 'active'
        reason: live?.reason ?? null,
        approvedBy: live?.approvedBy ?? null,
        expiresAt: live?.expiresAt ?? null,
        remainingSeconds: live?.expiresAt ? Math.max(0, Math.floor((live.expiresAt.getTime() - now) / 1000)) : null,
      };
    });
  }

  /** The caller's **eligible** privileged roles — what they MAY activate (for the self-service UI, S036). */
  async listMyEligibility(userId: string): Promise<Array<Record<string, unknown>>> {
    const rows = await this.assignments.find({
      where: { userId, status: 'eligible' },
      relations: { role: { application: true } },
    });
    return rows
      .filter((a) => a.role?.privileged)
      .map((a) => ({
        roleId: a.roleId,
        role: `${a.role.application.name} — ${a.role.name}`,
        maxHours: a.role.activationMaxHours,
        requiresApproval: a.role.activationRequiresApproval,
        requiresMfa: a.role.activationRequiresMfa,
      }));
  }

  /** The caller's activations (newest first) with a computed remaining time for live windows. */
  async listMine(userId: string): Promise<Array<Record<string, unknown>>> {
    const rows = await this.activations.find({
      where: { activatedBy: userId },
      relations: { assignment: { role: { application: true } } },
      order: { createdAt: 'DESC' },
    });
    const now = Date.now();
    return rows.map((a) => ({
      id: a.id,
      status: a.status,
      reason: a.reason,
      requestedHours: a.requestedHours,
      startedAt: a.startedAt,
      expiresAt: a.expiresAt,
      role: a.assignment?.role ? `${a.assignment.role.application.name} — ${a.assignment.role.name}` : null,
      remainingSeconds: a.expiresAt ? Math.max(0, Math.floor((a.expiresAt.getTime() - now) / 1000)) : null,
    }));
  }

  /**
   * S034 — auto-expiry. A **tighter-cadence** sweep (every minute, vs the daily leaver branch) closes
   * every `active` window whose `expires_at` has passed: revoke the membership (reuse the S005 revoke
   * path), mark the activation `expired`, and return the assignment to `eligible` (eligibility persists —
   * ADR-018). Idempotent: a closed window is excluded by the `status = active` filter; a **failed revoke
   * leaves the window active** so the next sweep retries (no stuck window, AVL-P1).
   *
   * Cadence rationale: `@Cron` is a decorator (evaluated at class-load) so it cannot read ConfigService —
   * a literal is required. One minute is the tightest meaningful granularity for a window measured in
   * hours (bounded expiry lag << the window). Make it env-driven only if that lag ever needs tuning (would
   * require SchedulerRegistry + dynamic registration in onModuleInit).
   */
  @Cron(CronExpression.EVERY_MINUTE, { name: 'pim-activation-sweep' })
  async sweepExpired(): Promise<void> {
    const expired = await this.activations.find({
      where: { status: 'active', expiresAt: LessThan(new Date()) },
      relations: { assignment: { role: true } },
    });
    if (expired.length) this.log.log(`PIM activation sweep: ${expired.length} expired window(s) to close`);
    for (const a of expired) await this.closeWindow(a, 'expired', 'system');
  }

  /**
   * S035 (ADR-018, T15 / FR-PIM-8) — JIT drift detection. A standing membership in a **privileged/JIT**
   * role that is **not backed by an active activation** is drift (someone set an `active` assignment
   * out-of-band, or an expiry flip was lost): revoke the membership, return the assignment to `eligible`,
   * and alert. Never touches an assignment that DOES hold an active window (no false positive). This is
   * the PIM-specific complement to the core reconcile (which already catches a membership with no active
   * assignment at all); here the gap is an `active` assignment with no live window.
   *
   * Cadence: hourly — drift is an out-of-band exception, not the hot path (the per-minute sweep is the
   * primary expiry control), so an hourly reconciliation is sufficient. Fixed literal for the same
   * decorator-at-class-load reason as the sweep above.
   */
  @Cron(CronExpression.EVERY_HOUR, { name: 'pim-jit-drift' })
  async detectJitDrift(): Promise<number> {
    const activeJit = (
      await this.assignments.find({ where: { status: 'active' }, relations: { role: true } })
    ).filter((a) => a.role?.privileged);
    let drift = 0;
    for (const a of activeJit) {
      const live = await this.activations.findOne({ where: { assignmentId: a.id, status: 'active' } });
      if (live) continue; // backed by a real window → not drift
      this.log.warn(`JIT drift: active assignment ${a.id} (user ${a.userId}, role ${a.roleId}) has no active activation → revoking`);
      try {
        await this.sync.revoke(a);
      } catch (e) {
        this.log.warn(`JIT drift: revoke failed for ${a.id}, will retry next run: ${String(e)}`);
        continue;
      }
      a.status = 'eligible';
      a.syncedAt = null;
      await this.assignments.save(a);
      await this.audit.record({ actor: 'system', action: 'activation.drift_revoked', entityType: 'assignment', entityId: a.id, detail: { user: a.userId, roleId: a.roleId } });
      drift++;
    }
    if (drift) this.log.warn(`PIM JIT drift: ${drift} standing membership(s) revoked`);
    return drift;
  }

  /** S034 — the user ends their own active window early → immediate revoke. */
  async deactivate(actor: string, activationId: string): Promise<Activation> {
    const activation = await this.activations.findOne({
      where: { id: activationId },
      relations: { assignment: { role: true } },
    });
    if (!activation) throw new NotFoundException(`activation ${activationId} not found`);
    if (activation.activatedBy !== actor) throw new ForbiddenException('you can only deactivate your own activation');
    if (activation.status !== 'active') {
      throw new ConflictException(`activation is ${activation.status} and cannot be deactivated`);
    }
    const closed = await this.closeWindow(activation, 'cancelled', actor);
    if (!closed) throw new ServiceUnavailableException('could not revoke the membership right now; please retry');
    return activation;
  }

  /**
   * Close a window: revoke the membership (reuse S005), mark the activation terminal, and return the
   * assignment to `eligible`. Returns `false` if the revoke failed (the window stays `active` → retried)
   * so a terminal status is NEVER set on an un-revoked membership.
   */
  private async closeWindow(activation: Activation, terminal: 'expired' | 'cancelled', actor: string): Promise<boolean> {
    const assignment = activation.assignment;
    try {
      if (assignment) await this.sync.revoke(assignment);
    } catch (e) {
      this.log.warn(`activation ${activation.id}: revoke failed, will retry next sweep: ${String(e)}`);
      return false;
    }
    if (assignment && assignment.status === 'active') {
      assignment.status = 'eligible'; // eligibility persists (ADR-018) — not revoked
      assignment.syncedAt = null;
      await this.assignments.save(assignment);
    }
    activation.status = terminal;
    await this.activations.save(activation);
    await this.audit.record({ actor, action: terminal === 'expired' ? 'activation.expired' : 'activation.deactivated', entityType: 'activation', entityId: activation.id, detail: {
      assignmentId: activation.assignmentId,
    } });
    return true;
  }
}
