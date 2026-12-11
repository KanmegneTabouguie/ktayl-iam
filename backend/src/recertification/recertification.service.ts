import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { Recertification } from './entities/recertification.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { AuditService } from '../catalog/audit.service.js';
import { SyncService } from '../sync/sync.service.js';
import type { AppConfig } from '../config/configuration.js';

const DAY_MS = 86_400_000;

/**
 * IGA-03 / S051 (ADR-022) — the recertification **scheduler**. Automatically opens a review item for each
 * active assignment that has reached its yearly anniversary (rolling, not a big-bang campaign) and has no open
 * item, routed to the **role owner** (fallback approver if unresolved). Idempotent. The reviewer decision is
 * S052; the non-response auto-revoke is S053.
 */
@Injectable()
export class RecertificationService {
  private readonly log = new Logger(RecertificationService.name);
  private readonly intervalDays: number;
  private readonly graceDays: number;
  private readonly fallbackApprover: string;

  // eslint-disable-next-line max-params -- NestJS DI constructor (injected dependencies)
  constructor(
    @InjectRepository(Recertification)
    private readonly recerts: Repository<Recertification>,
    @InjectRepository(Assignment)
    private readonly assignments: Repository<Assignment>,
    private readonly audit: AuditService,
    private readonly sync: SyncService,
    config: ConfigService,
  ) {
    const recert = config.get<AppConfig['recert']>('recert')!;
    this.intervalDays = recert.intervalDays;
    this.graceDays = recert.graceDays;
    this.fallbackApprover = config.get<AppConfig['directory']>('directory')!.fallbackApprover;
  }

  /**
   * Open a recertification item for every **due** active assignment with **no open item**. Due = the clock
   * (`last_certified_at`, or `granted_at` if never certified) is older than the interval. Returns how many
   * were opened. Idempotent (a pending item blocks re-opening).
   */
  async openDue(): Promise<number> {
    const cutoff = new Date(Date.now() - this.intervalDays * DAY_MS);
    const active = await this.assignments.find({ where: { status: 'active' }, relations: { role: true } });
    let opened = 0;
    for (const a of active) {
      const clock = a.lastCertifiedAt ?? a.grantedAt;
      if (clock >= cutoff) continue; // not yet due
      if (await this.recerts.exists({ where: { assignmentId: a.id, status: 'pending' } })) continue;
      const reviewer = a.role?.owner || this.fallbackApprover;
      const item = await this.recerts.save(
        this.recerts.create({ assignmentId: a.id, reviewer, dueAt: new Date(), status: 'pending' }),
      );
      await this.audit.record({ actor: 'system', action: 'recertification.opened', entityType: 'recertification', entityId: item.id, detail: {
        assignment: a.id,
        user: a.userId,
        reviewer,
      } });
      opened++;
    }
    return opened;
  }

  /** S051 — daily: open recertification items for newly-due access. */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT, { name: 'iam-recert-open' })
  async scheduledOpen(): Promise<void> {
    const opened = await this.openDue();
    if (opened) this.log.log(`recertification: opened ${opened} review item(s) for due access`);
  }

  /** Overdue pending items (older than `graceDays`) — used by the S053 auto-revoke sweep. */
  overduePending(graceDays: number): Promise<Recertification[]> {
    return this.recerts.find({
      where: { status: 'pending', dueAt: LessThan(new Date(Date.now() - graceDays * DAY_MS)) },
    });
  }

  /**
   * S053 — fail-safe: auto-revoke the access behind any pending item past the grace window (no reviewer
   * decision). Least-privilege by default — a non-reviewed access is removed, not silently kept (SEC-RC1).
   * Returns how many were auto-revoked. Idempotent.
   */
  async autoRevokeOverdue(): Promise<number> {
    const overdue = await this.overduePending(this.graceDays);
    let revoked = 0;
    for (const item of overdue) {
      const assignment = await this.assignments.findOne({ where: { id: item.assignmentId } });
      if (assignment) await this.revokeAssignment(assignment, 'system');
      item.status = 'auto_revoked';
      item.decidedBy = 'system';
      item.decidedAt = new Date();
      await this.recerts.save(item);
      await this.audit.record({ actor: 'system', action: 'recertification.auto_revoked', entityType: 'recertification', entityId: item.id, detail: {
        assignment: item.assignmentId,
        reviewer: item.reviewer,
      } });
      revoked++;
    }
    return revoked;
  }

  /** S053 — daily: auto-revoke access whose recertification was ignored past the grace window (fail-safe). */
  @Cron(CronExpression.EVERY_DAY_AT_1AM, { name: 'iam-recert-auto-revoke' })
  async scheduledAutoRevoke(): Promise<void> {
    const n = await this.autoRevokeOverdue();
    if (n) this.log.warn(`recertification: auto-revoked ${n} un-reviewed access(es) past the grace window (fail-safe)`);
  }

  /** The pending review items for a reviewer (their queue — S054 UI), enriched with the holder + role name. */
  async listForReviewer(reviewer: string): Promise<{ id: string; user: string; role: string; dueAt: Date }[]> {
    const items = await this.recerts.find({ where: { reviewer, status: 'pending' }, order: { dueAt: 'ASC' } });
    const out: { id: string; user: string; role: string; dueAt: Date }[] = [];
    for (const item of items) {
      const a = await this.assignments.findOne({
        where: { id: item.assignmentId },
        relations: { role: { application: true } },
      });
      const role = a?.role ? `${a.role.application?.name ?? ''} / ${a.role.name}`.replace(/^ \/ /, '') : '(unknown)';
      out.push({ id: item.id, user: a?.userId ?? item.assignmentId, role, dueAt: item.dueAt });
    }
    return out;
  }

  /** Load a decidable (pending) item + its assignment; enforces assigned-reviewer + no-self-review. */
  private async loadDecidable(itemId: string, actor: string): Promise<{ item: Recertification; assignment: Assignment }> {
    const item = await this.recerts.findOne({ where: { id: itemId } });
    if (!item) throw new NotFoundException(`recertification ${itemId} not found`);
    if (item.status !== 'pending') throw new ConflictException(`recertification is already ${item.status}`);
    if (actor !== item.reviewer) {
      throw new ForbiddenException('only the assigned reviewer may decide this recertification');
    }
    const assignment = await this.assignments.findOne({ where: { id: item.assignmentId } });
    if (!assignment) throw new NotFoundException(`assignment ${item.assignmentId} not found`);
    if (actor === assignment.userId) {
      throw new ForbiddenException('no self-review of your own access (SEC-RC2)');
    }
    return { item, assignment };
  }

  /** S052 — the reviewer confirms the access is still needed → reset the clock (next review in ~1 year). */
  async certify(itemId: string, actor: string): Promise<Recertification> {
    const { item, assignment } = await this.loadDecidable(itemId, actor);
    item.status = 'certified';
    item.decidedBy = actor;
    item.decidedAt = new Date();
    await this.recerts.save(item);
    assignment.lastCertifiedAt = new Date();
    await this.assignments.save(assignment);
    await this.audit.record({ actor, action: 'recertification.certified', entityType: 'recertification', entityId: item.id, detail: {
      assignment: assignment.id,
      user: assignment.userId,
    } });
    return item;
  }

  /** S052 — the reviewer judges the access no longer needed → revoke it (reuse the S005 revoke path). */
  async revoke(itemId: string, actor: string): Promise<Recertification> {
    const { item, assignment } = await this.loadDecidable(itemId, actor);
    item.status = 'revoked';
    item.decidedBy = actor;
    item.decidedAt = new Date();
    await this.recerts.save(item);
    await this.revokeAssignment(assignment, actor);
    await this.audit.record({ actor, action: 'recertification.revoked', entityType: 'recertification', entityId: item.id, detail: {
      assignment: assignment.id,
      user: assignment.userId,
    } });
    return item;
  }

  /** Revoke an assignment (shared by the reviewer revoke S052 + the auto-revoke sweep S053). Idempotent. */
  private async revokeAssignment(assignment: Assignment, actor: string): Promise<void> {
    if (assignment.status !== 'revoked') {
      assignment.status = 'revoked';
      assignment.revokedBy = actor;
      assignment.revokedAt = new Date();
      await this.assignments.save(assignment);
      await this.audit.record({ actor, action: 'assignment.revoked', entityType: 'assignment', entityId: assignment.id, detail: {
        user: assignment.userId,
        roleId: assignment.roleId,
        via: 'recertification',
      } });
    }
    await this.sync.revoke(assignment).catch((e) => {
      this.log.warn(`revoke of assignment ${assignment.id} failed (will reconcile): ${String(e)}`);
    });
  }
}
