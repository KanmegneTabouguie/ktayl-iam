import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AppConfig } from '../config/configuration.js';
import { Application, type AppTier } from '../catalog/entities/application.entity.js';
import {
  DIRECTORY_PROVIDER,
  type DirectoryProvider,
  CONDITIONAL_ACCESS_PROVIDER,
  type ConditionalAccessProvider,
} from '../directory/directory-provider.port.js';
import { AuditService } from '../catalog/audit.service.js';

/** The outcome of ensuring an app's tier policy is bound (S039). `drift` = the live state was off and corrected. */
export type BindingAction = 'skipped' | 'noop' | 'bound' | 'unbound' | 'app-missing' | 'error';
export interface EnsureResult {
  app: string;
  action: BindingAction;
  drift: boolean;
}

/**
 * IGA-08 / S038+S039 (ADR-019) — Conditional Access. An application's **tier** selects which Authentik
 * policy binds to its application; the platform is the **binding authority**, Authentik **enforces** the
 * MFA/session conditions in its native flows (ADR-001 — single enforcement point, nothing re-implemented).
 *
 * S038: tier→policy resolution (fail-safe) + the bind primitive.
 * S039: **bind at provision** (`ensureBoundById`, called best-effort from the sync engine) + an hourly
 * **binding-drift reconcile** (`reconcileBindings`) that re-binds a restricted app whose required policy was
 * removed out-of-band. Fail-safe toward **stronger**: a restricted app with no configured policy is an
 * error (never unbound), and reconcile only ever *adds* the required policy — it never strips a protection.
 */
@Injectable()
export class ConditionalAccessService {
  private readonly log = new Logger(ConditionalAccessService.name);
  private readonly cfg: AppConfig['conditionalAccess'];
  private readonly adminGroup: string;

  // eslint-disable-next-line max-params -- NestJS DI: two IdP ports (directory reads + conditional-access engine, ADR-030) + config + repo + audit
  constructor(
    config: ConfigService,
    @Inject(DIRECTORY_PROVIDER) private readonly authentik: DirectoryProvider,
    @Inject(CONDITIONAL_ACCESS_PROVIDER) private readonly ca: ConditionalAccessProvider,
    @InjectRepository(Application)
    private readonly apps: Repository<Application>,
    private readonly audit: AuditService,
  ) {
    this.cfg = config.get<AppConfig['conditionalAccess']>('conditionalAccess')!;
    this.adminGroup = config.get<AppConfig['oidc']>('oidc')!.adminGroup;
  }

  /**
   * The Authentik policy a tier requires, or `null` if the tier needs none (public, or internal with no
   * configured policy). **Throws** for a `restricted` tier with no configured policy — SEC-C2: a restricted
   * app must NEVER silently run without its MFA policy (fail-safe, not fail-open).
   */
  resolvePolicyForTier(tier: AppTier): string | null {
    if (tier === 'public') return null;
    if (tier === 'internal') return this.cfg.internalPolicy || null;
    // restricted
    if (!this.cfg.restrictedPolicy) {
      throw new Error(
        'Conditional Access: restricted tier has no CA_RESTRICTED_POLICY configured — refusing to leave ' +
          'a restricted app without MFA (SEC-C2)',
      );
    }
    return this.cfg.restrictedPolicy;
  }

  /**
   * Bind the tier-appropriate policy to an app's Authentik application (stateless primitive). Idempotent —
   * an existing binding is reused. Returns the bound PolicyBinding id, or `null` when the tier needs none.
   */
  async bindForApp(authentikAppRef: string, tier: AppTier): Promise<string | null> {
    const policy = this.resolvePolicyForTier(tier);
    if (!policy) return null;
    const appPk = await this.ca.getApplicationRef(authentikAppRef);
    if (!appPk) {
      throw new Error(`Conditional Access: Authentik application "${authentikAppRef}" not found`);
    }
    return this.ca.bindPolicy(appPk, policy);
  }

  /**
   * Ensure a single application's tier policy is bound and its stored `authentikPolicyRef` is accurate
   * (S039). Idempotent + stateful: binds a missing required policy (drift), unbinds a stale ref when the
   * tier no longer needs one (governed downgrade cleanup), and persists the ref. Degrades to `skipped` when
   * Authentik isn't configured; a restricted-tier misconfiguration is audited + reported (never unbound).
   */
  async ensureBound(app: Application): Promise<EnsureResult> {
    if (!this.authentik.configured) return { app: app.name, action: 'skipped', drift: false };

    let policy: string | null;
    try {
      policy = this.resolvePolicyForTier(app.tier);
    } catch (e) {
      return this.reportMisconfigured(app, e);
    }

    const appPk = await this.ca.getApplicationRef(app.authentikAppRef);
    if (!appPk) {
      this.log.warn(`conditional-access: Authentik application "${app.authentikAppRef}" not found`);
      return { app: app.name, action: 'app-missing', drift: true };
    }
    // Tier needs a policy → ensure it's bound; tier needs none → remove a stale tracked binding.
    return policy ? this.ensureBindingPresent(app, appPk, policy) : this.unbindStale(app);
  }

  /** A restricted app with no configured policy — report + audit, never unbind (fail-safe toward stronger). */
  private async reportMisconfigured(app: Application, e: unknown): Promise<EnsureResult> {
    this.log.error(`conditional-access: ${app.name} (${app.tier}) — ${String(e)}`);
    await this.audit.record({
      actor: 'system',
      action: 'conditional_access.misconfigured',
      entityType: 'application',
      entityId: app.id,
      detail: { tier: app.tier, error: String(e) },
    });
    return { app: app.name, action: 'error', drift: true };
  }

  /** The tier needs no policy: remove a stale tracked binding (governed downgrade cleanup). */
  private async unbindStale(app: Application): Promise<EnsureResult> {
    if (!app.authentikPolicyRef) return { app: app.name, action: 'noop', drift: false };
    await this.ca.unbindPolicy(app.authentikPolicyRef);
    app.authentikPolicyRef = null;
    await this.apps.save(app);
    await this.audit.record({
      actor: 'system',
      action: 'conditional_access.unbound',
      entityType: 'application',
      entityId: app.id,
      detail: { tier: app.tier },
    });
    this.log.log(`conditional-access: unbound stale policy from "${app.name}" (now ${app.tier})`);
    return { app: app.name, action: 'unbound', drift: true };
  }

  /** The tier needs `policy`: ensure it is bound (heal if missing = drift) + persist the ref. */
  private async ensureBindingPresent(app: Application, appPk: string, policy: string): Promise<EnsureResult> {
    const existing = await this.ca.findPolicyBinding(appPk, policy);
    const bindingId = existing ?? (await this.ca.bindPolicy(appPk, policy));
    const drift = !existing || app.authentikPolicyRef !== bindingId;
    if (app.authentikPolicyRef !== bindingId) {
      app.authentikPolicyRef = bindingId;
      await this.apps.save(app);
    }
    if (!existing) {
      await this.audit.record({
        actor: 'system',
        action: 'conditional_access.bound',
        entityType: 'application',
        entityId: app.id,
        detail: { tier: app.tier, policy, binding: bindingId },
      });
      this.log.warn(`conditional-access: "${app.name}" (${app.tier}) had no required policy binding → bound ${bindingId}`);
    }
    return { app: app.name, action: existing ? 'noop' : 'bound', drift };
  }

  /** Load an application by id and ensure its binding (the hook the sync engine calls at provision, S039). */
  async ensureBoundById(applicationId: string): Promise<EnsureResult | null> {
    const app = await this.apps.findOne({ where: { id: applicationId } });
    if (!app) return null;
    return this.ensureBound(app);
  }

  /**
   * S039 — binding-drift reconcile across ALL applications (hourly). Re-binds a restricted app whose required
   * policy was removed out-of-band (T20) and cleans up stale bindings after a tier downgrade. Degrades to a
   * no-op when Authentik isn't configured.
   */
  async reconcileBindings(): Promise<{ checked: number; drift: number; errors: number }> {
    if (!this.authentik.configured) return { checked: 0, drift: 0, errors: 0 };
    const apps = await this.apps.find();
    let drift = 0;
    let errors = 0;
    for (const a of apps) {
      const r = await this.ensureBound(a);
      if (r.action === 'error' || r.action === 'app-missing') errors++;
      else if (r.drift) drift++;
    }
    return { checked: apps.length, drift, errors };
  }

  @Cron(CronExpression.EVERY_HOUR, { name: 'iam-ca-binding-reconcile' })
  async scheduledBindingReconcile(): Promise<void> {
    const r = await this.reconcileBindings();
    if (r.drift || r.errors) {
      this.log.warn(
        `conditional-access binding reconcile: ${r.drift} corrected, ${r.errors} error(s) across ${r.checked} app(s)`,
      );
    }
  }

  /**
   * S043 — change an application's **tier** (governed): audit the change (who / old / new, SEC-C5 — no
   * silent downgrade) and **atomically re-bind** its policy to the new tier (binds on upgrade, unbinds the
   * stale ref on downgrade). The re-bind is best-effort reported via the returned `EnsureResult`; a binding
   * issue never rolls back the audited tier change (the reconcile is the backstop).
   */
  async changeTier(
    appId: string,
    newTier: AppTier,
    actor: string,
  ): Promise<{ app: Application; binding: EnsureResult }> {
    const app = await this.apps.findOne({ where: { id: appId } });
    if (!app) throw new NotFoundException(`application ${appId} not found`);
    const oldTier = app.tier;
    if (oldTier !== newTier) {
      app.tier = newTier;
      await this.apps.save(app);
      await this.audit.record({
        actor,
        action: 'application.tier_changed',
        entityType: 'application',
        entityId: app.id,
        detail: { application: app.name, old: oldTier, new: newTier },
      });
      this.log.log(`conditional-access: "${app.name}" tier ${oldTier} → ${newTier} (by ${actor})`);
    }
    const binding = await this.ensureBound(app);
    return { app, binding };
  }

  /**
   * S043 — the applied Conditional-Access policy per application (evidence for the auditor / who-has-what).
   * `enforcement` is the control the tier dictates; `bound` is whether the platform has it bound in Authentik.
   */
  async policyEvidence(): Promise<
    { application: string; tier: AppTier; enforcement: string; bound: boolean }[]
  > {
    const apps = await this.apps.find({ order: { name: 'ASC' } });
    return apps.map((a) => ({
      application: a.name,
      tier: a.tier,
      enforcement:
        a.tier === 'restricted' ? 'mfa-required' : a.tier === 'internal' ? 'authenticated' : 'none',
      bound: Boolean(a.authentikPolicyRef),
    }));
  }

  /**
   * S041 (ADR-019, SEC-C3) — report active **admin-group** users who have **no enrolled MFA factor** (a
   * recovery-code `static` device alone does NOT count). Read-only: it surfaces the gap for IT, it never
   * provisions a device on a user's behalf. The admin-group MFA-enrollment flow (the enforcement) is bound
   * in Authentik at the MFA go-live (runbook S040). Degrades to an empty report when Authentik isn't configured.
   */
  async adminMfaGaps(): Promise<{ checked: number; gaps: string[] }> {
    if (!this.authentik.configured) return { checked: 0, gaps: [] };
    const admins = (await this.authentik.listUsers()).filter(
      (u) => u.isActive && u.groups.includes(this.adminGroup),
    );
    const gaps: string[] = [];
    for (const a of admins) {
      const devices = await this.ca.listMfaDevices(a.username);
      const hasSecondFactor = devices.some((d) => d && !d.includes('static'));
      if (!hasSecondFactor) gaps.push(a.username);
    }
    if (gaps.length) this.log.warn(`admin MFA gap: ${gaps.length}/${admins.length} admin(s) without an enrolled factor (SEC-C3)`);
    return { checked: admins.length, gaps };
  }
}
