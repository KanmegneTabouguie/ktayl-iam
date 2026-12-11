import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { Recertification } from './entities/recertification.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { AuditService } from '../catalog/audit.service.js';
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
  private readonly fallbackApprover: string;

  constructor(
    @InjectRepository(Recertification)
    private readonly recerts: Repository<Recertification>,
    @InjectRepository(Assignment)
    private readonly assignments: Repository<Assignment>,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.intervalDays = config.get<AppConfig['recert']>('recert')!.intervalDays;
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
}
