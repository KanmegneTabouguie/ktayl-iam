/**
 * Role / group naming standard (ADR-026) — a single, parseable convention for `authentik_group_ref` so the
 * SAME IAM platform scales to multiple countries/BUs without rework. Shape:
 *
 *   ktayl-<scope>-<app>-<role>
 *
 *   • `ktayl`  — org constant.
 *   • <scope>  — `global` (cross-country) OR an ISO-3166-1 alpha-2 country code (`fr`, `de`, …) OR a BU code.
 *                This is the EXPANSION dimension — filtering/reporting by country is a prefix match.
 *   • <app>    — application/domain slug (kebab), aligned with `authentik_app_ref`.
 *   • <role>   — functional role/level (kebab): `admin`, `readonly`, `underwriter`, `finance-officer`.
 *
 * Everything is lowercase kebab. The standard is parseable (→ `{ scope, app, role }`) so a report can slice
 * « all roles in France » (`scope === 'fr'`) or « all underwriters » across countries.
 */
export const ORG_PREFIX = 'ktayl';

/** `global`, an ISO-3166-1 alpha-2 country code, or a short BU code (2–8 lowercase alphanum). */
export type RoleScope = 'global' | string;

/**
 * ADR-029 — the role's access level on its application: `read` (consult only, no mutation) or `write`
 * (can perform write actions). Governance dimension; enforcement stays in the target app (scope for
 * scope-based apps like underwriting `policy:read|write`, group/role for claims), or the IAM guards.
 */
export type AccessLevel = 'read' | 'write';

const READ_HINT = /(^|-)(read|readonly|read-only|view|viewer|lecteur|lecture|consult|audit|auditor|analyst|observer)(-|$)/;

/** Best-effort access level from a role name (used to backfill + default): read-ish names → read, else write. */
export function deriveAccessLevel(roleName: string): AccessLevel {
  return READ_HINT.test(slugify(roleName)) ? 'read' : 'write';
}

/** The one-char code suffix for an access level: read → `r`, write → `w`. */
export function accessSuffix(access: AccessLevel): string {
  return access === 'read' ? 'r' : 'w';
}

export interface RoleGroupParts {
  scope: RoleScope;
  app: string;
  role: string;
}

const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SCOPE = /^(global|[a-z]{2}|[a-z0-9]{2,8})$/; // global | ISO-3166 alpha-2 | BU code

function assertKebab(value: string, field: string): void {
  if (!KEBAB.test(value)) {
    throw new Error(`role-naming: ${field} must be lowercase kebab-case (got "${value}")`);
  }
}

/** Build the standardized `authentik_group_ref` from its parts (validates each segment). */
export function buildRoleGroupRef(parts: RoleGroupParts): string {
  const scope = (parts.scope || 'global').toLowerCase();
  if (!SCOPE.test(scope)) throw new Error(`role-naming: invalid scope "${scope}" (global | country | BU)`);
  assertKebab(parts.app, 'app');
  assertKebab(parts.role, 'role');
  return `${ORG_PREFIX}-${scope}-${parts.app}-${parts.role}`;
}

/** Lowercase kebab-case a free-text segment (e.g. a human role name "Finance Officer" → "finance-officer"). */
export function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * The role's **business code** (unique, human-readable) from free-text inputs — slugifies app + role so it
 * always yields a valid standardized code (`ktayl-<scope>-<app>-<role>`). Used by the catalog on role
 * creation; `buildRoleGroupRef` stays the strict validator for already-kebab inputs.
 */
export function roleCode(scope: RoleScope, appRef: string, roleName: string, access?: AccessLevel): string {
  const base = buildRoleGroupRef({
    scope: (scope || 'global').toLowerCase(),
    app: slugify(appRef),
    role: slugify(roleName),
  });
  // ADR-029 — append the access suffix (-r/-w) so the code encodes read/write, e.g.
  // ktayl-fr-core-underwriter-w. Omitted when access is not supplied (legacy callers).
  return access ? `${base}-${accessSuffix(access)}` : base;
}

/** Parse a standardized ref back to its parts, or null if it doesn't follow the standard. */
export function parseRoleGroupRef(ref: string): RoleGroupParts | null {
  const m = /^ktayl-([a-z0-9]{2,8})-([a-z0-9-]+)-([a-z0-9-]+)$/.exec(ref);
  if (!m) return null;
  const [, scope, app, role] = m;
  // The last kebab segment is the role; everything between app-start and it (minus one) is the app. Since
  // both app and role may contain hyphens, we keep the greedy split: app = first token, role = the rest.
  // For unambiguous multi-segment names, prefer buildRoleGroupRef (which the UI/seeds use).
  return { scope, app, role };
}

/** True if a group ref follows the standard (ktayl-<scope>-<app>-<role>). */
export function isStandardRoleGroupRef(ref: string): boolean {
  return /^ktayl-(global|[a-z]{2}|[a-z0-9]{2,8})-[a-z0-9-]+-[a-z0-9-]+$/.test(ref) && !ref.endsWith('-');
}
