import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AppConfig } from '../config/configuration.js';
import { ServiceAccount } from '../service-accounts/entities/service-account.entity.js';
import { AuditService } from '../catalog/audit.service.js';
import {
  generateClientId,
  generateClientSecret,
  hashSecret,
  signToken,
  verifySecret,
  verifyToken,
  type WorkloadTokenClaims,
} from './workload-crypto.js';

export interface IssuedToken {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  scope: string;
}

/**
 * IGA-09 (ADR-020) — the workload token authority. ktayl-iam issues a short-lived scoped token to a
 * service account via a client-credentials grant it owns (HS256 + scrypt, workload-crypto). Least-privilege:
 * the issued scope is the account's granted set ∩ the requested scope (empty grant → nothing). Fail-closed:
 * a blank signing key disables issuance + verification entirely. Every issuance is audited.
 */
@Injectable()
export class WorkloadService {
  private readonly log = new Logger(WorkloadService.name);
  private readonly cfg: AppConfig['workload'];

  constructor(
    @InjectRepository(ServiceAccount) private readonly accounts: Repository<ServiceAccount>,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.cfg = config.get<AppConfig['workload']>('workload')!;
  }

  /** True when a signing key is configured — otherwise the whole workload-token feature is fail-closed. */
  get enabled(): boolean {
    return Boolean(this.cfg.signingKey);
  }

  private nowSeconds(): number {
    return Math.floor(Date.now() / 1000);
  }

  /**
   * S062 — mint (or rotate) an account's workload client credential. Generates a client_id + secret, stores
   * only the scrypt hash, returns the secret ONCE (never retrievable again). Audited. Admin action.
   */
  async mintCredential(accountId: string, actor: string): Promise<{ clientId: string; clientSecret: string }> {
    const account = await this.accounts.findOneByOrFail({ id: accountId });
    const rotated = Boolean(account.workloadClientId);
    const clientId = account.workloadClientId ?? generateClientId(account.name);
    const clientSecret = generateClientSecret();
    account.workloadClientId = clientId;
    account.workloadClientSecretHash = hashSecret(clientSecret);
    await this.accounts.save(account);
    await this.audit.record({
      actor,
      action: 'workload.credential_minted',
      entityType: 'service_account',
      entityId: account.id,
      detail: { account: account.name, clientId, rotated },
    });
    return { clientId, clientSecret };
  }

  /**
   * S062 — the client-credentials grant. Validates the secret (constant-time) against an ACTIVE account and
   * issues a short-lived token carrying the granted ∩ requested scopes. Bad creds / inactive → 401. The
   * endpoint is fail-closed when no signing key is configured.
   */
  async issueToken(clientId: string, clientSecret: string, requestedScope?: string): Promise<IssuedToken> {
    if (!this.enabled) throw new ServiceUnavailableException('workload tokens are not enabled');
    const account = clientId ? await this.accounts.findOne({ where: { workloadClientId: clientId } }) : null;
    const invalid = new UnauthorizedException('invalid_client');
    if (!account || account.status !== 'active') throw invalid;
    if (!verifySecret(clientSecret, account.workloadClientSecretHash)) throw invalid;

    const granted = account.scopes ?? [];
    const requested = (requestedScope ?? '').split(/\s+/).filter(Boolean);
    const effective = requested.length ? granted.filter((s) => requested.includes(s)) : granted;
    const scope = effective.join(' ');
    const token = signToken({ sub: account.workloadClientId!, scope }, this.cfg.signingKey, this.cfg.ttlSeconds, this.nowSeconds());
    await this.audit.record({
      actor: 'system',
      action: 'workload.token_issued',
      entityType: 'service_account',
      entityId: account.id,
      detail: { account: account.name, clientId, scope },
    });
    return { access_token: token, token_type: 'Bearer', expires_in: this.cfg.ttlSeconds, scope };
  }

  /**
   * S064 — set an account's least-privilege authorization policy (scopes + purpose). Governed admin action;
   * scopes are de-duplicated + sorted; a blank purpose stores null. Audited `workload.policy_updated`.
   */
  async setPolicy(
    accountId: string,
    input: { scopes: string[]; purpose?: string | null },
    actor: string,
  ): Promise<ServiceAccount> {
    const account = await this.accounts.findOneByOrFail({ id: accountId });
    account.scopes = [...new Set(input.scopes)].sort();
    account.purpose = input.purpose?.trim() ? input.purpose.trim() : null;
    await this.accounts.save(account);
    await this.audit.record({
      actor,
      action: 'workload.policy_updated',
      entityType: 'service_account',
      entityId: account.id,
      detail: { account: account.name, scopes: account.scopes, purpose: account.purpose },
    });
    return account;
  }

  /** Verify a bearer workload token (signature + expiry). Null if disabled or invalid (used by the guard). */
  verify(token: string): WorkloadTokenClaims | null {
    if (!this.enabled) return null;
    return verifyToken(token, this.cfg.signingKey, this.nowSeconds());
  }
}
