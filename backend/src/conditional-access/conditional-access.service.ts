import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../config/configuration.js';
import type { AppTier } from '../catalog/entities/application.entity.js';
import { AuthentikClient } from '../directory/authentik.client.js';

/**
 * IGA-08 / S038 (ADR-019) — Conditional Access. An application's **tier** selects which Authentik policy
 * binds to its Authentik application; the platform is the **binding authority**, Authentik **enforces** the
 * MFA/session conditions in its native flows (ADR-001 — single enforcement point, nothing re-implemented).
 *
 * This service owns the tier→policy **resolution** (fail-safe) and the **bind/unbind** mechanics. Binding
 * at provision + the binding-drift reconcile are wired in S039; the live MFA flow is authored in S040.
 */
@Injectable()
export class ConditionalAccessService {
  private readonly log = new Logger(ConditionalAccessService.name);
  private readonly cfg: AppConfig['conditionalAccess'];

  constructor(
    config: ConfigService,
    private readonly authentik: AuthentikClient,
  ) {
    this.cfg = config.get<AppConfig['conditionalAccess']>('conditionalAccess')!;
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
   * Bind the tier-appropriate policy to an app's Authentik application. **Idempotent** (an existing binding
   * is reused). Returns the bound PolicyBinding id, or `null` when the tier needs no policy. Used by the
   * provisioning path (S039); callers guard on `authentik.configured` before invoking in a degraded env.
   */
  async bindForApp(authentikAppRef: string, tier: AppTier): Promise<string | null> {
    const policy = this.resolvePolicyForTier(tier);
    if (!policy) return null;
    const appPk = await this.authentik.getApplicationPk(authentikAppRef);
    if (!appPk) {
      throw new Error(`Conditional Access: Authentik application "${authentikAppRef}" not found`);
    }
    const bindingId = await this.authentik.bindPolicy(appPk, policy);
    this.log.log(`bound policy ${policy} to app "${authentikAppRef}" (${tier}) → binding ${bindingId}`);
    return bindingId;
  }
}
