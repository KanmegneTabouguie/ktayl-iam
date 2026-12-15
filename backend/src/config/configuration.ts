/**
 * Typed configuration + env validation.
 * OIDC / DB / session values come from the environment (ESO→Vault in-cluster; never in Git).
 */
export interface AppConfig {
  nodeEnv: string;
  port: number;
  frontendUrl: string;
  sessionSecret: string;
  /** Session cookie lifetime (hours) — env SESSION_MAX_AGE_HOURS, default 8. A session-duration policy. */
  sessionMaxAgeHours: number;
  database: {
    host: string;
    port: number;
    user: string;
    password: string;
    name: string;
  };
  oidc: {
    issuer: string;
    authorizationURL: string;
    tokenURL: string;
    userInfoURL: string;
    clientID: string;
    clientSecret: string;
    callbackURL: string;
    scope: string;
    adminGroup: string;
    /**
     * S008 multi-user login: if set, a user must be in this birthright/staff group (or the admin
     * group) to reach the console; if EMPTY (default) any authenticated Authentik user is admitted
     * (Authentik's app binding is the outer gate). `adminGroup` membership → AuthUser.isAdmin.
     */
    staffGroup: string;
  };
  directory: {
    /** Authentik API base (read-only directory), e.g. https://auth.devandre.sbs/api/v3 */
    authentikApiUrl: string;
    authentikApiToken: string;
    /**
     * SEPARATE, elevated Authentik token used ONLY to set a new employee's initial password at
     * onboarding (`POST /core/users/{pk}/set_password/`). Kept distinct from `authentikApiToken`
     * (which stays least-privilege, groups-only — threat T4) so the password-setting privilege is
     * isolated. Blank → the Joiner skips setting the Authentik password (logs it).
     */
    authentikCredentialToken: string;
    /** Odoo HR (manager source of truth, JSON-RPC). Blank creds → HR unavailable → fallback approver. */
    odooUrl: string;
    odooDb: string;
    odooUsername: string;
    odooApiKey: string;
    /** `hr.employee` field holding the matricule (Odoo has no `employee_number`; default `identification_id`). */
    odooMatriculeField: string;
    /** Matricule that approves when a manager can't be resolved from HR (AC-4, flagged). */
    fallbackApprover: string;
    /**
     * Matricule of the Security/Platform approver — the governance leg for a SERVICE-ACCOUNT request
     * (IGA-06/S022), replacing the HR-manager leg (a service account has no manager). Four-eyes still
     * applies (it must differ from the requester + the owner). Defaults to the fallback approver.
     */
    securityApprover: string;
  };
  /**
   * S023 — Vault KV-v2 write for a minted SERVICE-ACCOUNT credential. Config-gated: blank addr/token →
   * provisioning still creates the Authentik account + mints the token, but the credential is NOT
   * persisted (only the planned ref is stored on the row; a consumer's ESO ExternalSecret reads the
   * same path once a write-scoped token is wired). The write-token is least-privilege (create on
   * `secret/data/platform/service-accounts/*` only) — delivered via ESO→Vault, never in Git.
   */
  vault: {
    addr: string; // https://vault.devandre.sbs
    token: string; // write-scoped to platform/service-accounts/*
    mount: string; // secret
    basePath: string; // platform/service-accounts
  };
  workflow: {
    /**
     * DEV-ONLY: let an admin pass the acting `approver` matricule on a decision (to demo four-eyes
     * from the single admin console before multi-user login exists). The server STILL enforces
     * approver ≠ requester and approver-must-match-an-assigned-leg. Default false → prod uses the
     * real signed-in approver only.
     */
    allowApproverOverride: boolean;
  };
  sync: {
    /**
     * Authentik groups the platform EXCLUSIVELY owns — only here will the reconcile REMOVE a
     * hand-added membership. For every other governed group reconcile only RE-ADDS missing members
     * (heals hand-removal) and ALERTS on extras, so it can never nuke a hand-managed group's
     * membership (e.g. `Platform Admins`). Empty by default = safe (add + alert only). Env:
     * RECONCILE_EXCLUSIVE_GROUPS (comma-separated).
     */
    exclusiveGroups: string[];
  };
  /** S015/S016 — HR Joiner/Mover/Leaver lifecycle intake + workspace provisioning. */
  lifecycle: {
    /** NATS JetStream the HR producer (Odoo/n8n) publishes signed J/M/L events to. Blank → consumer off. */
    natsUrl: string;
    natsStream: string; // HR_LIFECYCLE
    natsSubject: string; // hr.lifecycle.> (we filter joiner/mover/leaver)
    /** Shared HMAC-SHA256 key the producer signs with (Vault platform/hr-lifecycle). Blank → unsigned/dev. */
    signingKey: string;
    /** The all-staff birthright group a Joiner is added to → the whole workplace suite. */
    workplaceGroup: string;
    /** Stalwart mailbox provisioning (JMAP). Blank adminSecret → mailbox step skipped (logged). */
    stalwartJmapUrl: string; // http://stalwart.mail.svc:8080/jmap
    stalwartAdminUser: string; // admin
    stalwartAdminSecret: string;
    mailDomain: string; // devandre.sbs
    /**
     * MVP: shared DEFAULT initial mailbox password given to every new employee (so the mailbox + the
     * Nextcloud Mail account can be auto-provisioned with a known value). Employees rotate it to a
     * personal one later (self-service, TODO). Blank → fall back to a random per-employee password.
     * Set via env DEFAULT_MAILBOX_PASSWORD (ESO→Vault) — never hardcoded.
     */
    defaultMailboxPassword: string;
  };
  /** ADR-013/028 — the n8n integration seam (external-collaborator → Odoo HR worker). */
  integration: {
    /**
     * Shared service key n8n presents as `X-IAM-Service-Key` to call the `hr-worker-ref` writeback
     * (ADR-013). From Vault→ESO. **Blank → the writeback endpoint is fail-closed** (denies all).
     */
    serviceKey: string;
    /**
     * The n8n Webhook URL IAM POSTs the signed `onboarded` event to (ADR-013). **Blank → webhook emit is
     * off** (the durable NATS publish still happens). Set via env N8N_ONBOARD_WEBHOOK_URL.
     */
    n8nOnboardWebhookUrl: string;
    /**
     * This IAM instance's own base URL (ADR-013b) — stamped into the `onboarded` event so n8n binds the HR
     * worker ref back to the RIGHT env (one n8n serves dev+prod). env IAM_CALLBACK_BASE_URL
     * (dev `https://iam-dev.10.0.0.200.nip.io`, prod `https://iam.10.0.0.200.nip.io`).
     */
    iamCallbackBaseUrl: string;
  };
  /**
   * #63 — Transactional email via **Resend** (the shared-infra mail capability, NOT Stalwart which only
   * provisions mailboxes). **Blank `resendApiKey` → `MailerService.send` is a logged no-op** (dev + tests
   * never send), mirroring how the sync/stalwart legs degrade. Per-project isolation = the Resend tag
   * `app:ktayl-iam` on a verified-domain `from` (`noreply@kanmegne.com`) — shared-infra/docs/email.md.
   */
  mail: {
    resendApiKey: string; // RESEND_API_KEY (fallback RESEND_SMTP_KEY)
    from: string; // MAIL_FROM, default "ktayl-IAM <noreply@kanmegne.com>" (verified root domain)
    replyTo: string; // RESEND_REPLY_TO (e.g. contact@kanmegne.com)
  };
  /**
   * IGA-07 (ADR-018) — PIM activation policy. `maxActivationHours` is the org-tunable **operational**
   * cap on a privileged activation window (env PIM_MAX_ACTIVATION_HOURS, default 24). It is clamped at
   * the service layer to the hard **structural** ceiling `PIM_ABSOLUTE_MAX_HOURS` — the compile-time
   * bound the DTO `@Max()` decorators enforce, since a decorator argument is evaluated at class-load and
   * cannot read runtime config. Lower it for a stricter org policy; it can never exceed the structural ceiling.
   */
  pim: {
    maxActivationHours: number; // PIM_MAX_ACTIVATION_HOURS, default 24
    /**
     * IGA-08/S042 (ADR-019) — PIM step-up MFA freshness. A `requires_mfa` activation opens only with an
     * Authentik authentication no older than `stepUpMaxAgeSeconds` AND using one of `stepUpMethods` (the
     * OIDC `amr` values). Fail-closed: a stale or non-MFA session is rejected (SEC-C4, T19).
     */
    stepUpMaxAgeSeconds: number; // PIM_STEPUP_MAX_AGE_SECONDS, default 300
    stepUpMethods: string[]; // PIM_STEPUP_METHODS (amr), default mfa,otp,hwk,webauthn,totp
  };
  /**
   * IGA-08 (ADR-019) — Conditional Access. An application's `tier` selects which Authentik policy binds at
   * provision. The tier→policy mapping is **configuration** (a governed deployment artefact), not a runtime
   * table. A blank `restrictedPolicy` is **fail-safe**: a restricted app with no resolvable MFA policy is an
   * ERROR (SEC-C2), never a silent no-MFA. `internalPolicy` blank = internal apps need no explicit policy
   * (a valid authenticated session suffices). Values are Authentik policy pks/uuids. Enforcement stays in
   * Authentik's native flows (this is only the binding mapping).
   */
  conditionalAccess: {
    restrictedPolicy: string; // CA_RESTRICTED_POLICY — bound to restricted-tier apps (MFA)
    internalPolicy: string; // CA_INTERNAL_POLICY — bound to internal-tier apps; blank = none
  };
  /**
   * ADR-009/IGA-07 — external-collaborator engagement-length policy. `expiryDefaultDays` is applied when a
   * request omits a duration; both are clamped at the service layer to the structural ceiling
   * `EXPIRY_CEILING_DAYS` (the compile-time bound the DTO `@Max()` enforces — a decorator can't read config).
   * Lower them for a stricter org policy; they can never exceed the structural ceiling.
   */
  externalCollaborator: {
    expiryCeilingDays: number; // EXTERNAL_EXPIRY_CEILING_DAYS, default 180
    expiryDefaultDays: number; // EXTERNAL_EXPIRY_DEFAULT_DAYS, default 90
  };
  /**
   * IGA-05 (ADR-021) — Segregation of Duties. `exceptionWindowDays` is the time-box granted to an approved
   * SoD exception (env SOD_EXCEPTION_WINDOW_DAYS, default 90): an accepted conflict is never permanent, it
   * expires and is re-reviewed. A policy value, hence config (not hardcoded).
   */
  sod: {
    exceptionWindowDays: number; // SOD_EXCEPTION_WINDOW_DAYS, default 90
  };
  /**
   * IGA-03 (ADR-022) — access recertification. `intervalDays` = how often each access is re-reviewed
   * (env RECERT_INTERVAL_DAYS, default 365 — annual); `graceDays` = how long a pending review may sit before
   * the non-response auto-revoke fires (env RECERT_GRACE_DAYS, default 30). Policy values, hence config.
   */
  recert: {
    intervalDays: number; // RECERT_INTERVAL_DAYS, default 365
    graceDays: number; // RECERT_GRACE_DAYS, default 30
  };
  /**
   * IGA-04 (ADR-023) — outbound SCIM 2.0 provisioning. The per-app bearer token is kept OUT of the DB
   * (T33): it is resolved from env as `SCIM_TOKEN_<SLUG>` (the app's Authentik slug upper-cased, `-`→`_`),
   * falling back to `defaultToken` (`SCIM_TOKEN`). `tokensByKey` is keyed by that normalised suffix. Blank
   * token (and/or no base URL on the app) → the app is not SCIM-provisioned (Authentik-only). Use
   * {@link scimTokenFor} to resolve a slug → token.
   */
  scim: {
    defaultToken: string;
    tokensByKey: Record<string, string>;
  };
  /**
   * IGA-09 (ADR-020) — workload / AI-agent authorization tokens. `signingKey` signs the short-lived HS256
   * client-credentials token (Vault→ESO in prod). **Blank → the /oauth/token endpoint + the WorkloadTokenGuard
   * are DISABLED (fail-closed)** — no workload token can be issued or accepted. `ttlSeconds` is the token
   * lifetime (small blast radius). Policy values, hence config.
   */
  workload: {
    signingKey: string;
    ttlSeconds: number;
  };
}

/** Normalise an app slug to its SCIM env-key suffix (`ktayl-core` → `KTAYL_CORE`). */
export function scimTokenKey(slug: string): string {
  return slug.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}

/** Resolve the SCIM bearer token for an app slug: a per-app `SCIM_TOKEN_<SLUG>` else the default. */
export function scimTokenFor(scim: AppConfig['scim'], slug: string): string {
  return scim.tokensByKey[scimTokenKey(slug)] ?? scim.defaultToken;
}

const REQUIRED = [
  'DATABASE_HOST',
  'DATABASE_USER',
  'DATABASE_PASSWORD',
  'DATABASE_NAME',
  'SESSION_SECRET',
  'AUTHENTIK_ISSUER',
  'AUTHENTIK_AUTH_URL',
  'AUTHENTIK_TOKEN_URL',
  'AUTHENTIK_USERINFO_URL',
  'AUTHENTIK_CLIENT_ID',
  'AUTHENTIK_CLIENT_SECRET',
  'AUTHENTIK_CALLBACK_URL',
] as const;

/**
 * HMAC signing keys that, IF set, must be strong enough to resist brute force (SEC-WL4). A blank key is
 * allowed (the feature is then fail-closed/disabled), but a configured-yet-weak key is a boot-time error —
 * never a silent weak secret. 32 chars ≈ 256 bits of key material, the floor for HMAC-SHA256.
 */
const SIGNING_KEYS = ['WORKLOAD_TOKEN_SIGNING_KEY', 'HR_LIFECYCLE_SIGNING_KEY'] as const;
export const MIN_SIGNING_KEY_LENGTH = 32;

export function validateEnv(env: Record<string, unknown>): Record<string, unknown> {
  const missing = REQUIRED.filter((k) => !env[k]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  const weak = SIGNING_KEYS.filter((k) => {
    const v = env[k];
    return typeof v === 'string' && v.length > 0 && v.length < MIN_SIGNING_KEY_LENGTH;
  });
  if (weak.length > 0) {
    throw new Error(
      `Signing key(s) too short (min ${MIN_SIGNING_KEY_LENGTH} chars for HMAC-SHA256): ${weak.join(', ')}`,
    );
  }
  return env;
}

type Env = Record<string, string | undefined>;

function loadDatabase(e: Env): AppConfig['database'] {
  return {
    host: e.DATABASE_HOST as string,
    port: Number(e.DATABASE_PORT ?? 5432),
    user: e.DATABASE_USER as string,
    password: e.DATABASE_PASSWORD as string,
    name: e.DATABASE_NAME as string,
  };
}

function loadOidc(e: Env): AppConfig['oidc'] {
  return {
    issuer: e.AUTHENTIK_ISSUER as string,
    authorizationURL: e.AUTHENTIK_AUTH_URL as string,
    tokenURL: e.AUTHENTIK_TOKEN_URL as string,
    userInfoURL: e.AUTHENTIK_USERINFO_URL as string,
    clientID: e.AUTHENTIK_CLIENT_ID as string,
    clientSecret: e.AUTHENTIK_CLIENT_SECRET as string,
    callbackURL: e.AUTHENTIK_CALLBACK_URL as string,
    // NOTE: passport-openidconnect ALWAYS prepends `openid` — so this must NOT include it, or the authorize
    // request gets a duplicate `openid` scope and Authentik rejects it ("invalid_request: malformed").
    scope: e.AUTHENTIK_SCOPE ?? 'profile email groups',
    // Real Authentik taxonomy — the admin group is "Platform Admins" (the old `ktayl-admin`
    // default never existed and 401'd every login; the overlay already sets this).
    adminGroup: e.ADMIN_GROUP ?? 'Platform Admins',
    staffGroup: (e.STAFF_GROUP ?? '') as string, // empty = admit any authenticated user (S008)
  };
}

/** ADR-028 — Odoo HR connection (manager source of truth). Blank api-key → HR unavailable → fallback. */
function loadOdoo(e: Env): Pick<AppConfig['directory'], 'odooUrl' | 'odooDb' | 'odooUsername' | 'odooApiKey' | 'odooMatriculeField'> {
  return {
    odooUrl: (e.ODOO_URL ?? '') as string,
    odooDb: (e.ODOO_DB ?? 'odoo') as string,
    odooUsername: (e.ODOO_USERNAME ?? 'admin') as string,
    odooApiKey: (e.ODOO_API_KEY ?? '') as string,
    odooMatriculeField: (e.ODOO_EMPLOYEE_MATRICULE_FIELD ?? 'identification_id') as string,
  };
}

function loadDirectory(e: Env): AppConfig['directory'] {
  return {
    authentikApiUrl: (e.AUTHENTIK_API_URL ?? authentikApiFromIssuer(e.AUTHENTIK_ISSUER)) as string,
    authentikApiToken: (e.AUTHENTIK_API_TOKEN ?? '') as string,
    authentikCredentialToken: (e.AUTHENTIK_CREDENTIAL_TOKEN ?? '') as string,
    ...loadOdoo(e),
    fallbackApprover: (e.FALLBACK_APPROVER ?? '') as string,
    securityApprover: (e.SECURITY_APPROVER ?? e.FALLBACK_APPROVER ?? '') as string,
  };
}

function loadVault(e: Env): AppConfig['vault'] {
  return {
    addr: (e.VAULT_ADDR ?? '') as string,
    token: (e.VAULT_TOKEN ?? '') as string,
    mount: (e.VAULT_KV_MOUNT ?? 'secret') as string,
    basePath: (e.VAULT_SA_BASE_PATH ?? 'platform/service-accounts') as string,
  };
}

function loadSync(e: Env): AppConfig['sync'] {
  return {
    exclusiveGroups: String(e.RECONCILE_EXCLUSIVE_GROUPS ?? '')
      .split(',')
      .map((g) => g.trim())
      .filter(Boolean),
  };
}

function loadLifecycleMail(e: Env): Pick<
  AppConfig['lifecycle'],
  'stalwartJmapUrl' | 'stalwartAdminUser' | 'stalwartAdminSecret' | 'mailDomain' | 'defaultMailboxPassword'
> {
  return {
    stalwartJmapUrl: (e.STALWART_JMAP_URL ?? '') as string,
    stalwartAdminUser: (e.STALWART_ADMIN_USER ?? 'admin') as string,
    stalwartAdminSecret: (e.STALWART_ADMIN_SECRET ?? '') as string,
    mailDomain: (e.MAIL_DOMAIN ?? 'devandre.sbs') as string,
    defaultMailboxPassword: (e.DEFAULT_MAILBOX_PASSWORD ?? '') as string,
  };
}

function loadLifecycle(e: Env): AppConfig['lifecycle'] {
  return {
    natsUrl: (e.HR_NATS_URL ?? '') as string,
    natsStream: (e.HR_LIFECYCLE_STREAM ?? 'HR_LIFECYCLE') as string,
    natsSubject: (e.HR_LIFECYCLE_SUBJECT ?? 'hr.lifecycle.>') as string,
    signingKey: (e.HR_LIFECYCLE_SIGNING_KEY ?? '') as string,
    workplaceGroup: (e.WORKPLACE_GROUP ?? 'Workplace Users') as string,
    ...loadLifecycleMail(e),
  };
}

function loadIntegration(e: Env): AppConfig['integration'] {
  return {
    serviceKey: (e.IAM_SERVICE_KEY ?? '') as string,
    n8nOnboardWebhookUrl: (e.N8N_ONBOARD_WEBHOOK_URL ?? '') as string,
    iamCallbackBaseUrl: (e.IAM_CALLBACK_BASE_URL ?? '') as string,
  };
}

function loadMail(e: Env): AppConfig['mail'] {
  return {
    resendApiKey: (e.RESEND_API_KEY ?? e.RESEND_SMTP_KEY ?? '') as string,
    // Default to the VERIFIED root domain (kanmegne.com, DKIM/SPF/DMARC live) so mail is deliverable
    // immediately; per-project isolation is the Resend tag `app:ktayl-iam`. Override via MAIL_FROM to a
    // verified subdomain (e.g. noreply@iam.kanmegne.com) if/when it's added in Resend.
    from: (e.MAIL_FROM ?? e.RESEND_FROM_EMAIL ?? 'ktayl-IAM <noreply@kanmegne.com>') as string,
    replyTo: (e.RESEND_REPLY_TO ?? '') as string,
  };
}

function loadPim(e: Env): AppConfig['pim'] {
  // Floor at 1h; the upper bound (PIM_ABSOLUTE_MAX_HOURS) is applied where it's consumed (PimService),
  // so the structural ceiling stays a single domain constant rather than being duplicated here.
  return {
    maxActivationHours: Math.max(1, Number(e.PIM_MAX_ACTIVATION_HOURS ?? 24)),
    stepUpMaxAgeSeconds: Math.max(30, Number(e.PIM_STEPUP_MAX_AGE_SECONDS ?? 300)),
    stepUpMethods: String(e.PIM_STEPUP_METHODS ?? 'mfa,otp,hwk,webauthn,totp')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  };
}

function loadConditionalAccess(e: Env): AppConfig['conditionalAccess'] {
  return {
    restrictedPolicy: (e.CA_RESTRICTED_POLICY ?? '') as string,
    internalPolicy: (e.CA_INTERNAL_POLICY ?? '') as string,
  };
}

function loadExternalCollaborator(e: Env): AppConfig['externalCollaborator'] {
  // Defaults mirror the structural EXPIRY_CEILING_DAYS/EXPIRY_DEFAULT_DAYS (180/90); the service clamps the
  // config value to the structural ceiling, so a value above it is inert (the ceiling is the DTO @Max bound).
  return {
    expiryCeilingDays: Math.max(1, Number(e.EXTERNAL_EXPIRY_CEILING_DAYS ?? 180)),
    expiryDefaultDays: Math.max(1, Number(e.EXTERNAL_EXPIRY_DEFAULT_DAYS ?? 90)),
  };
}

export function loadConfig(): AppConfig {
  const e = process.env;
  return {
    nodeEnv: e.NODE_ENV ?? 'development',
    port: Number(e.PORT ?? 3000),
    frontendUrl: e.FRONTEND_URL ?? 'http://localhost:3001',
    sessionSecret: e.SESSION_SECRET as string,
    sessionMaxAgeHours: Math.max(1, Number(e.SESSION_MAX_AGE_HOURS ?? 8)),
    database: loadDatabase(e),
    oidc: loadOidc(e),
    directory: loadDirectory(e),
    vault: loadVault(e),
    workflow: {
      allowApproverOverride: (e.ALLOW_APPROVER_OVERRIDE ?? 'false') === 'true',
    },
    sync: loadSync(e),
    lifecycle: loadLifecycle(e),
    integration: loadIntegration(e),
    mail: loadMail(e),
    pim: loadPim(e),
    conditionalAccess: loadConditionalAccess(e),
    externalCollaborator: loadExternalCollaborator(e),
    sod: { exceptionWindowDays: Math.max(1, Number(e.SOD_EXCEPTION_WINDOW_DAYS ?? 90)) },
    recert: {
      intervalDays: Math.max(1, Number(e.RECERT_INTERVAL_DAYS ?? 365)),
      graceDays: Math.max(1, Number(e.RECERT_GRACE_DAYS ?? 30)),
    },
    scim: loadScim(e),
    workload: loadWorkload(e),
  };
}

/** IGA-09 — workload token config; blank signing key → the endpoint + guard are fail-closed (disabled). */
function loadWorkload(e: Env): AppConfig['workload'] {
  return {
    signingKey: (e.WORKLOAD_TOKEN_SIGNING_KEY ?? '') as string,
    ttlSeconds: Math.max(30, Number(e.WORKLOAD_TOKEN_TTL_SECONDS ?? 300)),
  };
}

/** IGA-04 — SCIM tokens: the default (`SCIM_TOKEN`) + any per-app `SCIM_TOKEN_<SLUG>` overrides. */
function loadScim(e: Env): AppConfig['scim'] {
  const tokensByKey: Record<string, string> = {};
  for (const [k, v] of Object.entries(e)) {
    const m = /^SCIM_TOKEN_(.+)$/.exec(k);
    if (m && v) tokensByKey[m[1].toUpperCase()] = String(v);
  }
  return { defaultToken: (e.SCIM_TOKEN ?? '') as string, tokensByKey };
}

/** Derive the Authentik API base from the OIDC issuer origin (…/application/o/<app>/ → …/api/v3). */
function authentikApiFromIssuer(issuer?: unknown): string {
  if (typeof issuer !== 'string' || !issuer) return '';
  try {
    return `${new URL(issuer).origin}/api/v3`;
  } catch {
    return '';
  }
}
