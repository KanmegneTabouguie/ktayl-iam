/**
 * DirectoryProvider — the IdP PORT (hexagonal boundary). PROPOSED, see ADR-030.
 *
 * STATUS: draft / not yet wired. This is the interface the governance domain SHOULD depend on
 * instead of the concrete `AuthentikClient`. Today ~18 modules inject `AuthentikClient` directly
 * (the concretion) and a switch to Entra ID would ripple through all of them (ADR-030). This port
 * is the anti-corruption boundary: the domain speaks **matricule (username)** + **group NAME**;
 * each concrete adapter maps those to its IdP's own identifiers — Authentik's integer `pk`, Entra's
 * objectId GUID — *behind this interface*. No vendor identifier ever crosses the port.
 *
 * Adapters:
 *   - `AuthentikDirectoryProvider` (today) — wraps the existing `AuthentikClient` unchanged.
 *   - `EntraDirectoryProvider`    (later) — Microsoft Graph; see the capability gaps in ADR-030.
 */

/** A directory user, vendor-neutral. `username` is the matricule (ADR-008), the domain's stable key. */
export interface DirectoryUser {
  username: string;
  name: string;
  email: string | null;
  isActive: boolean;
  groups: string[]; // group NAMES (not vendor ids)
}

export interface DirectoryGroup {
  name: string;
  memberCount: number;
}

/** The three user shapes the domain provisions (replaces Authentik's `path` + `type` leak). */
export type DirectoryUserKind = 'internal' | 'external' | 'service';

/**
 * Capabilities a concrete provider may or may not offer — IdPs diverge sharply here, so the domain
 * MUST branch on these rather than assume. Each maps to a redesign point in ADR-030.
 */
export interface DirectoryCapabilities {
  /** Set a user's password directly. Authentik: `set_password`. Entra: false (SSPR/federation only). */
  setPassword: boolean;
  /** Issue a self-service credential/invite link. Authentik: recovery link. Entra: B2B invitation. */
  recoveryLink: boolean;
  /** Mint a non-interactive service credential. Authentik: app-password token. Entra: SP client secret. */
  serviceCredential: boolean;
}

/** Nest DI token — consumers inject `@Inject(DIRECTORY_PROVIDER) private readonly dir: DirectoryProvider`. */
export const DIRECTORY_PROVIDER = Symbol('DirectoryProvider');

/**
 * The provisioning + directory surface the governance domain actually uses (extracted verbatim from the
 * consumer-facing methods of `AuthentikClient`; the leaky internals — `getUserPk`, `getGroupByName`,
 * the integer `pk`, `AkGroup` — stay PRIVATE to each adapter and are deliberately absent here).
 * All writes are idempotent (membership/existence checked before mutating).
 */
export interface DirectoryProvider {
  /** Whether the adapter is configured enough to read + provision (base URL + sync token). */
  readonly configured: boolean;
  /** What this IdP can do — the domain branches on these for the divergent operations (ADR-030). */
  readonly capabilities: DirectoryCapabilities;

  // ── reads ───────────────────────────────────────────────────────────────────
  listUsers(): Promise<DirectoryUser[]>;
  listGroups(): Promise<DirectoryGroup[]>;
  userExists(username: string): Promise<boolean>;
  /** Active = an enabled directory account (a leaver is disabled). Used for sponsor validation (IGA-07). */
  isActiveUser(username: string): Promise<boolean>;
  /** The group NAMES a user currently belongs to (leaver sweep + live-access merge). */
  getUserGroups(username: string): Promise<string[]>;

  // ── user lifecycle (idempotent get-or-create, keyed by matricule) ────────────
  /**
   * Ensure a user exists (consolidates `ensureUser`/`ensureExternalUser`/`ensureServiceAccount`).
   * Returns void — the domain re-keys by `username`, never by a vendor id (confirmed: no consumer
   * uses the former integer-pk return).
   */
  ensureUser(username: string, name: string, email: string | null, kind: DirectoryUserKind): Promise<void>;
  /** Disable a user → blocks all SSO login immediately (the leaver catch-all). Idempotent. */
  disableUser(username: string): Promise<boolean>;

  // ── group membership (idempotent; group addressed by NAME, adapter resolves the id) ──
  ensureGroup(name: string): Promise<void>;
  addUserToGroup(username: string, groupName: string): Promise<void>;
  removeUserFromGroup(username: string, groupName: string): Promise<void>;
  /** Current member usernames of a group (reconcile). [] if the group is absent. */
  groupMemberUsernames(name: string): Promise<string[]>;

  // ── credentials — GUARD with `capabilities` first (IdPs diverge; ADR-030) ────
  /** Set an initial password (onboarding). No-op/false if `capabilities.setPassword` is false. */
  setPassword(username: string, password: string): Promise<boolean>;
  /** A one-time self-credential/invite link, or null. Requires `capabilities.recoveryLink`. */
  createRecoveryLink(username: string): Promise<string | null>;
  /** Mint + return a service credential secret (rotates on re-issue). Requires `capabilities.serviceCredential`. */
  mintServiceCredential(username: string, identifier: string): Promise<string>;
}

/**
 * ConditionalAccessProvider — a SEPARATE, optional port (ADR-019). Not every IdP models policy the same
 * way: Authentik = `PolicyBinding`s on an Application; Entra = Conditional Access policies via Graph. Refs
 * (`appRef`, `policyRef`, binding ids) are OPAQUE strings — the domain already persists them as
 * `authentik_app_ref` / `authentik_policy_ref` (→ `idp_app_ref` / `idp_policy_ref`, ADR-030), so this port
 * passes them through without interpreting the vendor format.
 */
export const CONDITIONAL_ACCESS_PROVIDER = Symbol('ConditionalAccessProvider');

export interface ConditionalAccessProvider {
  /** Resolve an app slug to its opaque provider ref (the bind target), or null. */
  getApplicationRef(slug: string): Promise<string | null>;
  findPolicyBinding(appRef: string, policyRef: string): Promise<string | null>;
  bindPolicy(appRef: string, policyRef: string): Promise<string>;
  unbindPolicy(bindingId: string): Promise<void>;
  listPolicyBindings(appRef: string): Promise<{ id: string; policy: string }[]>;
  /** Enrolled MFA device type strings for a user (admin-MFA gap report). [] = none. */
  listMfaDevices(username: string): Promise<string[]>;
}
