import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AppConfig } from '../config/configuration.js';
import { scimTokenFor } from '../config/configuration.js';
import { Application } from '../catalog/entities/application.entity.js';
import { Assignment } from '../catalog/entities/assignment.entity.js';
import { AuditService } from '../catalog/audit.service.js';
import { ScimClient, type ScimTarget } from './scim.client.js';
import { ScimLink } from './entities/scim-link.entity.js';

/**
 * IGA-04 (ADR-023) — outbound SCIM 2.0 fan-out. Runs **alongside** the Authentik-group provisioning on the
 * existing provision/revoke seams: a user's first active assignment to a SCIM-enabled app creates (or
 * reactivates) the remote account; losing the last access deactivates it. **Membership-driven** (the
 * active-assignment count per app), **idempotent** (keyed by the stored external id / a userName lookup),
 * and **fail-safe** — a failed push NEVER rolls back the governed grant: the `scim_link` lands in `error`
 * and the reconcile (S059) re-applies it (SEC-SC2). The per-app bearer token is config, not a DB column (T33).
 */
@Injectable()
export class ScimService {
  private readonly log = new Logger(ScimService.name);
  private readonly scim: AppConfig['scim'];

  // eslint-disable-next-line max-params -- NestJS DI constructor (injected dependencies, cannot be an options object)
  constructor(
    @InjectRepository(ScimLink) private readonly links: Repository<ScimLink>,
    @InjectRepository(Application) private readonly apps: Repository<Application>,
    @InjectRepository(Assignment) private readonly assignments: Repository<Assignment>,
    private readonly client: ScimClient,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.scim = config.get<AppConfig['scim']>('scim')!;
  }

  /**
   * S057 — joiner fan-out. Called after an assignment is provisioned (best-effort, non-fatal). No-op unless
   * the assignment's app is SCIM-enabled + configured and the user holds ≥1 active assignment to it. Ensures
   * the remote account exists + active; records the external id in the link. Never throws (fail-safe).
   */
  async provisionForAssignment(assignment: Assignment): Promise<void> {
    const app = await this.appForAssignment(assignment);
    if (!this.isTargetable(app)) return;
    const target = this.targetFor(app!);
    if (!this.client.configured(target)) {
      this.log.warn(`SCIM enabled for app "${app!.name}" but no token configured — skipping (T33)`);
      return;
    }
    const userId = assignment.userId;
    if ((await this.activeCount(userId, app!.id)) < 1) return; // nothing active → not a provision
    try {
      const link = await this.ensureLink(app!.id, userId);
      if (link.status === 'active' && link.externalId) return; // idempotent fast-path (reconcile heals drift)
      const externalId = await this.ensureRemoteActive(target, userId);
      await this.markLinkActive(link, externalId);
      await this.audit.record({
        actor: 'system',
        action: 'scim.provisioned',
        entityType: 'application',
        entityId: app!.id,
        detail: { user: userId, app: app!.name, externalId },
      });
    } catch (e) {
      await this.flagError(app!.id, userId, 'provision', e);
    }
  }

  /**
   * S058 — leaver fan-out. Called on revoke (manual / recertification auto-revoke / leaver), best-effort.
   * Deactivates the remote account ONLY when this revoke removes the user's LAST active access to the app
   * (so revoking one of two roles does not orphan — SEC-SC1). `active:false`, never a hard delete. Idempotent
   * (already-deprovisioned → no-op). Never throws (fail-safe; the reconcile heals a failed push).
   */
  async deprovisionForAssignment(assignment: Assignment): Promise<void> {
    const app = await this.appForAssignment(assignment);
    if (!this.isTargetable(app)) return;
    const target = this.targetFor(app!);
    if (!this.client.configured(target)) return;
    const userId = assignment.userId;
    // Count remaining active access EXCLUDING this assignment — robust to the persist order of the revoke.
    if ((await this.activeCountExcluding(userId, app!.id, assignment.id)) > 0) return; // still has access → keep
    const link = await this.links.findOne({ where: { applicationId: app!.id, userId } });
    if (!link || link.status === 'deprovisioned') return; // nothing provisioned / idempotent
    try {
      if (link.externalId) await this.client.setActive(target, link.externalId, false);
      link.status = 'deprovisioned';
      link.lastSyncedAt = new Date();
      link.lastError = null;
      await this.links.save(link);
      await this.audit.record({
        actor: 'system',
        action: 'scim.deprovisioned',
        entityType: 'application',
        entityId: app!.id,
        detail: { user: userId, app: app!.name, externalId: link.externalId },
      });
    } catch (e) {
      await this.flagError(app!.id, userId, 'deprovision', e);
    }
  }

  // ── shared helpers (reused by deprovision S058 + reconcile S059) ─────────────

  /** The SCIM-enabled application that owns this assignment's role, or null. */
  protected async appForAssignment(a: Assignment): Promise<Application | null> {
    return this.apps
      .createQueryBuilder('app')
      .innerJoin('app.roles', 'r')
      .where('r.id = :rid', { rid: a.roleId })
      .getOne();
  }

  protected isTargetable(app: Application | null): boolean {
    return Boolean(app?.scimEnabled && app.scimBaseUrl);
  }

  protected targetFor(app: Application): ScimTarget {
    return { baseUrl: app.scimBaseUrl ?? '', token: scimTokenFor(this.scim, app.authentikAppRef) };
  }

  /** Count of the user's currently-active assignments to any role of the given application. */
  protected activeCount(userId: string, appId: string): Promise<number> {
    return this.assignments
      .createQueryBuilder('a')
      .innerJoin('a.role', 'r')
      .where('a.userId = :u', { u: userId })
      .andWhere('a.status = :s', { s: 'active' })
      .andWhere('r.applicationId = :app', { app: appId })
      .getCount();
  }

  /** Active-assignment count to the app, EXCLUDING one assignment (the one being revoked). */
  protected activeCountExcluding(userId: string, appId: string, excludeId: string): Promise<number> {
    return this.assignments
      .createQueryBuilder('a')
      .innerJoin('a.role', 'r')
      .where('a.userId = :u', { u: userId })
      .andWhere('a.status = :s', { s: 'active' })
      .andWhere('r.applicationId = :app', { app: appId })
      .andWhere('a.id != :ex', { ex: excludeId })
      .getCount();
  }

  protected async ensureLink(applicationId: string, userId: string): Promise<ScimLink> {
    const found = await this.links.findOne({ where: { applicationId, userId } });
    return found ?? this.links.create({ applicationId, userId, status: 'active', externalId: null });
  }

  /** Find the remote user (reactivate if deactivated) or create it; returns the external id. */
  protected async ensureRemoteActive(target: ScimTarget, userName: string): Promise<string> {
    const found = await this.client.findUserByUserName(target, userName);
    if (found) {
      if (!found.active) await this.client.setActive(target, found.id, true);
      return found.id;
    }
    const created = await this.client.createUser(target, { userName });
    return created.id;
  }

  protected async markLinkActive(link: ScimLink, externalId: string): Promise<void> {
    link.externalId = externalId;
    link.status = 'active';
    link.lastSyncedAt = new Date();
    link.lastError = null;
    await this.links.save(link);
  }

  /** Fail-safe: flag the link `error` (grant kept) + audit; never throws (reconcile re-applies). */
  protected async flagError(
    applicationId: string,
    userId: string,
    op: 'provision' | 'deprovision' | 'reconcile',
    e: unknown,
  ): Promise<void> {
    try {
      const link = await this.ensureLink(applicationId, userId);
      link.status = 'error';
      link.lastError = String(e).slice(0, 1000);
      await this.links.save(link);
      await this.audit.record({
        actor: 'system',
        action: `scim.${op}_failed`,
        entityType: 'application',
        entityId: applicationId,
        detail: { user: userId, error: String(e) },
      });
    } catch (inner) {
      this.log.error(`SCIM ${op} error-flagging ${userId}@${applicationId} also failed: ${String(inner)}`);
    }
    this.log.warn(`SCIM ${op} ${userId}@${applicationId} failed (non-fatal): ${String(e)}`);
  }
}
