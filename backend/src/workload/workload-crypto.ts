import {
  createHmac,
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';

/**
 * IGA-09 (ADR-020) — self-contained workload-token crypto using ONLY Node's built-in `crypto` (no new
 * dependency). Two primitives:
 *   • a client-secret hash (`scrypt`, salted) so the secret is never stored in clear (SEC-WL3);
 *   • a compact HS256 JWT (sign/verify) for the short-lived scoped token (SEC-WL4).
 * ktayl-iam is the issuer/verifier (it owns the policy) — kept deliberately minimal (client-credentials
 * only), not a general-purpose JWT/OAuth library.
 */

const SCRYPT_KEYLEN = 32;

// ── client secret (scrypt) ───────────────────────────────────────────────────

/** A fresh random client secret (URL-safe, high entropy). */
export function generateClientSecret(): string {
  return randomBytes(32).toString('base64url');
}

/** A fresh client id for a named account (stable prefix + random suffix). */
export function generateClientId(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `wl-${slug || 'agent'}-${randomBytes(4).toString('hex')}`;
}

/** Hash a secret as `salt$hash` (hex). */
export function hashSecret(secret: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(secret, salt, SCRYPT_KEYLEN);
  return `${salt.toString('hex')}$${hash.toString('hex')}`;
}

/** Constant-time verify a secret against a stored `salt$hash`. False on any malformed/empty input. */
export function verifySecret(secret: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [saltHex, hashHex] = stored.split('$');
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = scryptSync(secret, Buffer.from(saltHex, 'hex'), expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

// ── HS256 JWT (minimal) ──────────────────────────────────────────────────────

export interface WorkloadTokenClaims {
  sub: string; // the workload client_id
  scope: string; // space-separated granted scopes
  iat: number;
  exp: number;
}

const b64u = (b: Buffer | string): string => Buffer.from(b).toString('base64url');

function sign(data: string, key: string): string {
  return createHmac('sha256', key).update(data).digest('base64url');
}

/** Sign a short-lived HS256 workload token. `nowSeconds` is injected (deterministic, testable). */
export function signToken(
  claims: { sub: string; scope: string },
  key: string,
  ttlSeconds: number,
  nowSeconds: number,
): string {
  const header = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64u(
    JSON.stringify({ sub: claims.sub, scope: claims.scope, iat: nowSeconds, exp: nowSeconds + ttlSeconds }),
  );
  const body = `${header}.${payload}`;
  return `${body}.${sign(body, key)}`;
}

/**
 * Verify an HS256 workload token: signature (constant-time) + expiry. Returns the claims, or null on any
 * failure (bad shape, wrong alg, bad signature, expired). Never throws.
 */
export function verifyToken(token: string, key: string, nowSeconds: number): WorkloadTokenClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts;
  const expectedSig = sign(`${header}.${payload}`, key);
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const h = JSON.parse(Buffer.from(header, 'base64url').toString()) as { alg?: string };
    if (h.alg !== 'HS256') return null;
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as WorkloadTokenClaims;
    if (typeof claims.exp !== 'number' || claims.exp <= nowSeconds) return null;
    return claims;
  } catch {
    return null;
  }
}

export { randomUUID };
