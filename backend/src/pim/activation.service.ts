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
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, Repository } from 'typeorm';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { Role } from '../catalog/entities/role.entity.js';
import { AuditService } from '../catalog/audit.service.js';
import { SyncService } from '../sync/sync.service.js';
import { Activation } from './entities/activation.entity.js';

const HOUR_MS = 3_600_000;

/**
 * IGA-07 / S032 (ADR-018) — the core PIM control: an **eligible** user **activates** a privileged role
 * for a **bounded window** (mandatory reason, `hours ≤ the role's max`). A non-gated role provisions the
 * Authentik group immediately (reuse S005) and sets the window; a gated role (approval/MFA) stays
 * `pending` until S033 completes it. Expiry is enforced by the S034 sweep.
 */
@Injectable()
export class ActivationService {
  private readonly log = new Logger(ActivationService.name);

  constructor(
    @InjectRepository(Activation)
    private readonly activations: Repository<Activation>,
    @InjectRepository(Assignment)
    private readonly assignments: Repository<Assignment>,
    private readonly sync: SyncService,
    private readonly audit: AuditService,
  ) {}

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

  /** Non-gated happy path: open the window + provision the Authentik membership (reuse S005). */
  private async openWindow(assignment: Assignment, actor: string, reason: string, hours: number): Promise<Activation> {
    const role = assignment.role;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + hours * HOUR_MS);
    assignment.status = 'active';
    assignment.grantedBy = `pim:activation:${actor}`;
    assignment.syncedAt = null;
    await this.assignments.save(assignment);
    const activation = await this.activations.save(
      this.activations.create({ assignmentId: assignment.id, activatedBy: actor, reason, requestedHours: hours, status: 'active', startedAt: now, expiresAt }),
    );
    // best-effort provision (a failed sync leaves it pending-sync → reconcile heals it, AVL-3).
    await this.sync.provision(assignment).catch((e) => {
      this.log.warn(`activation ${activation.id}: provision failed (will reconcile): ${String(e)}`);
    });
    await this.audit.record({ actor, action: 'activation.activated', entityType: 'activation', entityId: activation.id, detail: {
      role: `${role.application.name} / ${role.name}`,
      hours,
      expiresAt: expiresAt.toISOString(),
    } });
    return activation;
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
