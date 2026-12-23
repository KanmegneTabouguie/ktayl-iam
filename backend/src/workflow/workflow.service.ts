import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../config/configuration.js';
import { Role } from '../catalog/entities/role.entity.js';
import {
  Request as AccessRequest,
  type ApprovalDecision,
} from '../catalog/entities/request.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { AuditService } from '../catalog/audit.service.js';
import { ManagerResolverService } from '../directory/manager-resolver.service.js';
import {
  DIRECTORY_PROVIDER,
  type DirectoryProvider,
  type DirectoryUser,
} from '../directory/directory-provider.port.js';
import { SyncService } from '../sync/sync.service.js';
import { MailerService } from '../mail/mailer.service.js';
import { SodService, type SodConflict } from '../sod/sod.service.js';
import { resolveApprovers } from './approver-resolution.js';

export type Leg = 'manager' | 'owner';

/**
 * The dual-approval workflow (S004, the core control — ADR-007). A request for a role is gated by
 * TWO distinct approvers — the requester's manager (from HR) and the role owner — with no
 * self-approval (four-eyes, T1). Both must approve before anything is granted; either denial
 * rejects it. On both-approved it creates an `active` Assignment (pending-sync) and hands it to the
 * Authentik sync engine (S005); **nothing reaches Authentik before both approvals** (AC-5).
 */
@Injectable()
export class WorkflowService {
  private readonly log = new Logger(WorkflowService.name);
  private readonly backupApprover: string;
  private readonly frontendUrl: string;

  // eslint-disable-next-line max-params -- NestJS DI constructor (injected dependencies, cannot be an options object)
  constructor(
    @InjectRepository(AccessRequest)
    private readonly requests: Repository<AccessRequest>,
    @InjectRepository(Assignment)
    private readonly assignments: Repository<Assignment>,
    @InjectRepository(Role)
    private readonly roles: Repository<Role>,
    private readonly managerResolver: ManagerResolverService,
    private readonly audit: AuditService,
    private readonly sync: SyncService,
    private readonly mailer: MailerService,
    @Inject(DIRECTORY_PROVIDER) private readonly authentik: DirectoryProvider,
    config: ConfigService,
    private readonly sod: SodService,
  ) {
    this.backupApprover = config.get<AppConfig['directory']>('directory')!.fallbackApprover;
    this.frontendUrl = (config.get<string>('frontendUrl') ?? '').replace(/\/$/, '');
  }

  /**
   * File a request for a role. Resolves + freezes the two approvers (manager from HR, owner from
   * the role), applying the no-self-approval / four-eyes reassignment. Audited; nothing is granted.
   */
  /**
   * ADR-026 — resolve a role reference to its UUID: accept a `roleId` (used as-is) OR a `roleCode` (looked
   * up). 400 if neither is given, 404 if the code is unknown. Lets a client request by the human-readable code.
   */
  async resolveRoleId(roleId?: string, roleCode?: string): Promise<string> {
    if (roleId) return roleId;
    if (!roleCode) throw new BadRequestException('a request needs a roleId or a roleCode');
    const role = await this.roles.findOne({ where: { code: roleCode } });
    if (!role) throw new NotFoundException(`role with code "${roleCode}" not found`);
    return role.id;
  }

  async createRequest(
    requesterId: string,
    roleId: string,
    actor: string,
    batch?: { id: string; label: string | null },
  ): Promise<AccessRequest> {
    const role = await this.roles.findOne({ where: { id: roleId }, relations: { application: true } });
    if (!role) throw new NotFoundException(`role ${roleId} not found`);

    const mgr = await this.managerResolver.resolveManager(requesterId);
    const resolution = resolveApprovers({
      requesterId,
      managerFromHr: mgr.manager,
      roleOwner: role.owner,
      backup: this.backupApprover,
    });

    const req = await this.requests.save(
      this.requests.create({
        requesterId,
        roleId,
        status: 'pending',
        managerApprover: resolution.managerApprover,
        ownerApprover: resolution.ownerApprover,
        managerDecision: null,
        ownerDecision: null,
        batchId: batch?.id ?? null,
        batchLabel: batch?.label ?? null,
      }),
    );

    await this.audit.record({ actor: actor, action: 'request.created', entityType: 'request', entityId: req.id, detail: {
      requester: requesterId,
      application: role.application.name,
      role: role.name,
      managerApprover: resolution.managerApprover,
      ownerApprover: resolution.ownerApprover,
      managerSource: mgr.source,
      managerFallback: mgr.fallback,
      reassignments: resolution.notes,
      needsManualReview: resolution.needsManualReview,
    } });
    // #64 — best-effort: email the two frozen approvers that a decision awaits them (never throws).
    await this.notifyApprovers(req, role);
    return req;
  }

  /**
   * ADR-017 — a **batch** access-request: N roles submitted as one "demande" under a single `batchId`
   * (the trackable instance). **Each role gets its own independent two-leg four-eyes** (same manager, but
   * that role's own owner) — so a batch is a grouping, NOT a combined approval. Roles grant as each one's
   * four-eyes clears (governance-correct: no reason to withhold an already-approved role). At least one role.
   */
  async createBatchRequest(
    requesterId: string,
    roleIds: string[],
    actor: string,
    label?: string | null,
  ): Promise<{ batchId: string; label: string | null; requests: AccessRequest[] }> {
    const unique = [...new Set(roleIds)];
    if (unique.length === 0) throw new BadRequestException('a batch needs at least one role');
    const batchId = randomUUID();
    const batch = { id: batchId, label: label ?? null };
    const requests: AccessRequest[] = [];
    for (const roleId of unique) {
      requests.push(await this.createRequest(requesterId, roleId, actor, batch));
    }
    await this.audit.record({ actor: actor, action: 'request.batch_created', entityType: 'request_batch', entityId: batchId, detail: {
      requester: requesterId,
      roleCount: unique.length,
      label: label ?? null,
    } });
    return { batchId, label: label ?? null, requests };
  }

  /**
   * ADR-017 — the batch tracking view: every role-request under a `batchId`, in filing order, plus a
   * derived summary so a reader sees at a glance which roles are granted vs **blocked and on which leg**.
   */
  async getBatch(batchId: string): Promise<{
    batchId: string;
    label: string | null;
    requester: string;
    requests: AccessRequest[];
    summary: { total: number; granted: number; pending: number; denied: number; cancelled: number };
  }> {
    const requests = await this.requests.find({
      where: { batchId },
      relations: { role: { application: true } },
      order: { createdAt: 'ASC' },
    });
    if (requests.length === 0) throw new NotFoundException(`batch ${batchId} not found`);
    const count = (s: string) => requests.filter((r) => r.status === s).length;
    return {
      batchId,
      label: requests[0].batchLabel,
      requester: requests[0].requesterId,
      requests,
      summary: {
        total: requests.length,
        granted: count('approved'),
        pending: count('pending'),
        denied: count('denied'),
        cancelled: count('cancelled'),
      },
    };
  }

  /**
   * Record an approver's decision on their leg(s). Enforces: request still pending; no
   * self-approval; the approver actually owns an un-decided leg. Either denial rejects the whole
   * request; both approvals → `approved` + an `active` (pending-sync) Assignment handed to S005.
   */
  async decide(opts: {
    requestId: string;
    approver: string;
    decision: 'approved' | 'denied';
    comment: string | undefined;
    actor: string;
  }): Promise<AccessRequest> {
    const { requestId, approver, decision, comment, actor } = opts;
    const req = await this.loadDecidableRequest(requestId, approver);
    const legs = this.resolveApproverLegs(req, approver);

    const entry: ApprovalDecision = {
      approver,
      decision,
      at: new Date().toISOString(),
      ...(comment ? { comment } : {}),
    };
    await this.applyLegDecisions(req, legs, entry, { actor, approver, decision, comment });

    // AC-2: either denial rejects the whole request; nothing is provisioned.
    if (decision === 'denied') {
      req.status = 'denied';
      await this.requests.save(req);
      await this.audit.record({ actor: actor, action: 'request.denied', entityType: 'request', entityId: req.id, detail: { by: approver, legs } });
      await this.notifyRequester(req, 'denied'); // #64 — best-effort
      return req;
    }

    const bothApproved =
      req.managerDecision?.decision === 'approved' && req.ownerDecision?.decision === 'approved';
    if (!bothApproved) {
      // one leg approved; still pending the other (AC-1 order-independent, AC-5 nothing provisioned).
      await this.requests.save(req);
      return req;
    }

    // IGA-05/S045 — SoD gate (fail-closed): block a grant that would create a toxic role combination.
    // Nothing is provisioned; the request stays `sod_blocked` until a four-eyes exception clears it (S046).
    const conflicts = await this.sod.conflictsFor(req.requesterId, req.roleId);
    if (conflicts.length > 0) {
      req.status = 'sod_blocked';
      await this.requests.save(req);
      await this.audit.record({ actor, action: 'request.sod_blocked', entityType: 'request', entityId: req.id, detail: {
        requester: req.requesterId,
        conflicts: conflicts.map((c) => ({ rule: c.rule.id, heldRole: c.heldRoleId, severity: c.rule.severity })),
      } });
      return req;
    }

    // Both approved → grant. Create/activate the Assignment (pending-sync) and hand to S005.
    req.status = 'approved';
    await this.requests.save(req);
    const assignment = await this.grant(req.requesterId, req.roleId, 'workflow:both-approved');
    await this.audit.record({ actor: actor, action: 'request.approved', entityType: 'request', entityId: req.id, detail: {
      requester: req.requesterId,
      assignmentId: assignment.id,
    } });
    // AC-5: provisioning to Authentik happens ONLY now, via S005. A failed sync does not lose the
    // assignment (it stays active/pending-sync); the reconcile job heals it (AVL-3).
    await this.sync.provision(assignment).catch((e) => {
      this.log.warn(`provision of assignment ${assignment.id} failed (will reconcile): ${e}`);
    });
    await this.notifyRequester(req, 'approved'); // #64 — best-effort
    return req;
  }

  /**
   * IGA-05/S046 — resume a grant held `sod_blocked` (S045), once a four-eyes SoD exception has made the
   * conflict covered. Re-runs the (now exception-aware) SoD check: if clear → grant + provision + `approved`;
   * if still conflicting (no in-force exception yet) → left `sod_blocked`, nothing provisioned.
   */
  async resumeSodBlocked(requestId: string, actor: string): Promise<AccessRequest> {
    const req = await this.requests.findOne({ where: { id: requestId } });
    if (!req) throw new NotFoundException(`request ${requestId} not found`);
    if (req.status !== 'sod_blocked') {
      throw new ConflictException(`request is ${req.status}, not sod_blocked`);
    }
    const conflicts = await this.sod.conflictsFor(req.requesterId, req.roleId);
    if (conflicts.length > 0) return req; // still blocked — no in-force exception covers it yet

    req.status = 'approved';
    await this.requests.save(req);
    const assignment = await this.grant(req.requesterId, req.roleId, 'workflow:sod-exception-cleared');
    await this.audit.record({ actor, action: 'request.sod_resumed', entityType: 'request', entityId: req.id, detail: {
      requester: req.requesterId,
      assignmentId: assignment.id,
    } });
    await this.sync.provision(assignment).catch((e) => {
      this.log.warn(`provision of assignment ${assignment.id} failed (will reconcile): ${e}`);
    });
    await this.notifyRequester(req, 'approved'); // #64 — best-effort
    return req;
  }

  /** IGA-05/S046 (UI) — the SoD conflicts that hold a request (so the requester can request an exception). */
  async getSodConflicts(requestId: string): Promise<SodConflict[]> {
    const req = await this.requests.findOne({ where: { id: requestId } });
    if (!req) throw new NotFoundException(`request ${requestId} not found`);
    return this.sod.conflictsFor(req.requesterId, req.roleId);
  }

  /** Load a request that is in a decidable state (exists, pending, not self-approved). */
  private async loadDecidableRequest(requestId: string, approver: string): Promise<AccessRequest> {
    const req = await this.requests.findOne({
      where: { id: requestId },
      relations: { role: { application: true } },
    });
    if (!req) throw new NotFoundException(`request ${requestId} not found`);
    if (req.status !== 'pending') {
      throw new ConflictException(`request is already ${req.status} and cannot be decided again`);
    }
    // AC-4 (defence-in-depth beyond the at-creation reassignment): never self-approve.
    if (approver === req.requesterId) {
      throw new ForbiddenException('no self-approval: the requester cannot approve their own request');
    }
    return req;
  }

  /** The undecided approval legs this approver is assigned to (throws if none). */
  private resolveApproverLegs(req: AccessRequest, approver: string): Leg[] {
    const legs: Leg[] = [];
    if (approver === req.managerApprover && !req.managerDecision) legs.push('manager');
    if (approver === req.ownerApprover && !req.ownerDecision) legs.push('owner');
    if (legs.length === 0) {
      throw new ForbiddenException(
        'you are not an assigned approver for this request, or your leg is already decided',
      );
    }
    return legs;
  }

  /** Record the decision on each leg + its audit entry. */
  private async applyLegDecisions(
    req: AccessRequest,
    legs: Leg[],
    entry: ApprovalDecision,
    ctx: { actor: string; approver: string; decision: 'approved' | 'denied'; comment: string | undefined },
  ): Promise<void> {
    for (const leg of legs) {
      if (leg === 'manager') req.managerDecision = entry;
      else req.ownerDecision = entry;
      await this.audit.record({ actor: ctx.actor, action: `request.${leg}_${ctx.decision}`, entityType: 'request', entityId: req.id, detail: {
        approver: ctx.approver,
        leg,
        decision: ctx.decision,
        comment: ctx.comment ?? null,
      } });
    }
  }

  /** Idempotently create (or re-activate) the active Assignment for a user+role. */
  private async grant(userId: string, roleId: string, grantedBy: string): Promise<Assignment> {
    const existing = await this.assignments.findOne({ where: { userId, roleId } });
    if (existing) {
      existing.status = 'active';
      existing.grantedBy = grantedBy;
      existing.revokedBy = null;
      existing.revokedAt = null;
      existing.syncedAt = null;
      return this.assignments.save(existing);
    }
    return this.assignments.save(
      this.assignments.create({ userId, roleId, status: 'active', grantedBy, syncedAt: null }),
    );
  }

  // ── #64 notifications (best-effort; a mail failure NEVER breaks the workflow) ─────────────────────

  /** Resolve the directory users (email + display name) for the given matricules, in one read. Never throws. */
  private async resolveUsers(matricules: string[]): Promise<Map<string, DirectoryUser>> {
    const map = new Map<string, DirectoryUser>();
    const want = new Set(matricules.filter(Boolean));
    if (want.size === 0) return map;
    try {
      for (const u of await this.authentik.listUsers()) {
        if (want.has(u.username)) map.set(u.username, u);
      }
    } catch (e) {
      this.log.warn(`notify: directory lookup failed: ${String(e)}`);
    }
    return map;
  }

  /** Email the two frozen approvers that a role request awaits their decision. Never throws. */
  private async notifyApprovers(req: AccessRequest, role: Role): Promise<void> {
    if (!this.mailer.enabled) return;
    try {
      const approvers = [...new Set([req.managerApprover, req.ownerApprover].filter(Boolean) as string[])];
      const users = await this.resolveUsers([...approvers, req.requesterId]);
      const requesterLabel = users.get(req.requesterId)?.name || req.requesterId;
      const appRole = `${role.application.name} — ${role.name}`;
      const link = `${this.frontendUrl}/me/approvals`;
      for (const approver of approvers) {
        const email = users.get(approver)?.email;
        if (!email) continue;
        await this.mailer.send({
          to: email,
          subject: "[ktayl-IAM] Une demande d'accès attend votre validation",
          html: approverEmailHtml(requesterLabel, appRole, link),
        });
      }
    } catch (e) {
      this.log.warn(`notifyApprovers failed: ${String(e)}`);
    }
  }

  /** Email the requester the final decision (approved = "verte" / denied). Never throws. */
  private async notifyRequester(req: AccessRequest, decision: 'approved' | 'denied'): Promise<void> {
    if (!this.mailer.enabled) return;
    try {
      const email = (await this.resolveUsers([req.requesterId])).get(req.requesterId)?.email;
      if (!email) return;
      const appRole = req.role ? `${req.role.application.name} — ${req.role.name}` : 'votre demande';
      const link = `${this.frontendUrl}/me/requests`;
      const approved = decision === 'approved';
      await this.mailer.send({
        to: email,
        subject: approved
          ? "[ktayl-IAM] Votre demande d'accès est approuvée"
          : "[ktayl-IAM] Votre demande d'accès a été refusée",
        html: requesterEmailHtml(approved, appRole, link),
      });
    } catch (e) {
      this.log.warn(`notifyRequester failed: ${String(e)}`);
    }
  }

  listRequests(filter?: { approver?: string; requester?: string; status?: string }): Promise<AccessRequest[]> {
    const where: Record<string, unknown> = {};
    if (filter?.requester) where.requesterId = filter.requester;
    if (filter?.status) where.status = filter.status;
    // approver filter is applied in-memory (it spans two columns).
    return this.requests
      .find({ where, relations: { role: { application: true } }, order: { createdAt: 'DESC' } })
      .then((rows) =>
        filter?.approver
          ? rows.filter(
              (r) => r.managerApprover === filter.approver || r.ownerApprover === filter.approver,
            )
          : rows,
      );
  }

  /**
   * S009: the requests a given user may see without admin — the ones they RAISED plus the ones
   * awaiting THEIR decision (they're an assigned manager/owner leg). Never the whole queue.
   */
  async listForUser(matricule: string): Promise<AccessRequest[]> {
    const rows = await this.requests.find({
      relations: { role: { application: true } },
      order: { createdAt: 'DESC' },
    });
    return rows.filter(
      (r) =>
        r.requesterId === matricule ||
        r.managerApprover === matricule ||
        r.ownerApprover === matricule,
    );
  }

  async getRequest(id: string): Promise<AccessRequest> {
    const req = await this.requests.findOne({
      where: { id },
      relations: { role: { application: true } },
    });
    if (!req) throw new NotFoundException(`request ${id} not found`);
    return req;
  }

  /** S010: the requester cancels their OWN still-pending request (nothing was provisioned). */
  async cancel(requestId: string, actor: string): Promise<AccessRequest> {
    const req = await this.requests.findOne({ where: { id: requestId } });
    if (!req) throw new NotFoundException(`request ${requestId} not found`);
    if (req.requesterId !== actor) {
      throw new ForbiddenException('you can only cancel your own request');
    }
    if (req.status !== 'pending') {
      throw new ConflictException(`request is already ${req.status} and cannot be cancelled`);
    }
    req.status = 'cancelled';
    await this.requests.save(req);
    await this.audit.record({ actor: actor, action: 'request.cancelled', entityType: 'request', entityId: req.id, detail: { by: actor } });
    return req;
  }

  /** Revoke an active assignment (removes the Authentik membership via S005). */
  async revoke(assignmentId: string, actor: string): Promise<Assignment> {
    const a = await this.assignments.findOne({ where: { id: assignmentId }, relations: { role: true } });
    if (!a) throw new NotFoundException(`assignment ${assignmentId} not found`);
    if (a.status === 'revoked') throw new BadRequestException('assignment is already revoked');
    a.status = 'revoked';
    a.revokedBy = actor;
    a.revokedAt = new Date();
    await this.assignments.save(a);
    await this.audit.record({ actor: actor, action: 'assignment.revoked', entityType: 'assignment', entityId: a.id, detail: {
      user: a.userId,
      roleId: a.roleId,
    } });
    await this.sync.revoke(a).catch((e) => {
      this.log.warn(`revoke of assignment ${a.id} failed (will reconcile): ${e}`);
    });
    return a;
  }
}

// ── #64 email templates (plain, inline-styled HTML; FR, client-friendly) ────────────────────────

function emailShell(title: string, bodyHtml: string, link: string, cta: string): string {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#f4f6f5;font-family:Helvetica,Arial,sans-serif;color:#222">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
    <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #e0e0e0;border-radius:8px;overflow:hidden">
      <tr><td style="background:#2E8555;padding:16px 24px"><span style="color:#fff;font-size:18px;font-weight:bold">ktayl-IAM</span></td></tr>
      <tr><td style="padding:24px">
        <h1 style="margin:0 0 12px;font-size:17px;color:#205D3B">${title}</h1>
        ${bodyHtml}
        <p style="margin:24px 0 8px"><a href="${link}" style="background:#2E8555;color:#fff;text-decoration:none;padding:10px 18px;border-radius:6px;display:inline-block;font-size:14px">${cta}</a></p>
        <p style="margin:16px 0 0;font-size:12px;color:#888">Message automatique — plateforme de gouvernance des accès.</p>
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
}

/** Email to an approver (manager / role owner): a request awaits their decision. */
function approverEmailHtml(requester: string, appRole: string, link: string): string {
  return emailShell(
    'Une demande à valider',
    `<p style="margin:0 0 8px;font-size:14px"><strong>${requester}</strong> demande l'accès suivant&nbsp;:</p>
     <p style="margin:0 0 8px;font-size:14px;background:#f0f7f3;border-left:3px solid #2E8555;padding:8px 12px">${appRole}</p>
     <p style="margin:0;font-size:14px">Cette demande requiert <strong>deux validations</strong> (manager et responsable du rôle). Rien n'est accordé tant que les deux ne sont pas validées.</p>`,
    link,
    'Voir la demande',
  );
}

/** Email to the requester: the final decision on their request. */
function requesterEmailHtml(approved: boolean, appRole: string, link: string): string {
  const verdict = approved
    ? `<p style="margin:0 0 8px;font-size:14px;color:#2E8555"><strong>Votre demande est approuvée.</strong> L'accès est provisionné et s'appliquera à votre prochaine connexion.</p>`
    : `<p style="margin:0 0 8px;font-size:14px;color:#b3261e"><strong>Votre demande a été refusée.</strong> Aucun accès n'a été accordé.</p>`;
  return emailShell(
    approved ? 'Demande approuvée' : 'Demande refusée',
    `${verdict}<p style="margin:0;font-size:14px;background:#f0f7f3;border-left:3px solid #2E8555;padding:8px 12px">${appRole}</p>`,
    link,
    'Voir mes demandes',
  );
}
