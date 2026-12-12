import { describe, it, expect } from 'vitest';
import {
  generateClientId,
  generateClientSecret,
  hashSecret,
  signToken,
  verifySecret,
  verifyToken,
} from './workload-crypto.js';

const KEY = 'test-signing-key';

describe('workload-crypto — secret hashing (scrypt)', () => {
  it('verifies a correct secret and rejects a wrong one (never stores the value)', () => {
    const secret = generateClientSecret();
    const stored = hashSecret(secret);
    expect(stored).not.toContain(secret); // only salt$hash, never the value
    expect(verifySecret(secret, stored)).toBe(true);
    expect(verifySecret('wrong', stored)).toBe(false);
  });

  it('is salted — the same secret hashes differently each time', () => {
    const s = 'same-secret';
    expect(hashSecret(s)).not.toBe(hashSecret(s));
  });

  it('rejects a null / malformed stored hash', () => {
    expect(verifySecret('x', null)).toBe(false);
    expect(verifySecret('x', 'not-a-valid-hash')).toBe(false);
  });

  it('generateClientId is slugged + unique', () => {
    const a = generateClientId('KTAYL QA Finance');
    expect(a.startsWith('wl-ktayl-qa-finance-')).toBe(true);
    expect(a).not.toBe(generateClientId('KTAYL QA Finance'));
  });
});

describe('workload-crypto — HS256 token', () => {
  const now = 1_000_000;

  it('signs then verifies, returning the claims', () => {
    const t = signToken({ sub: 'wl-1', scope: 'contracts:read' }, KEY, 300, now);
    const claims = verifyToken(t, KEY, now + 10);
    expect(claims).toMatchObject({ sub: 'wl-1', scope: 'contracts:read', exp: now + 300 });
  });

  it('rejects an expired token', () => {
    const t = signToken({ sub: 'wl-1', scope: 'x' }, KEY, 300, now);
    expect(verifyToken(t, KEY, now + 301)).toBeNull();
  });

  it('rejects a token signed with another key (forgery)', () => {
    const t = signToken({ sub: 'wl-1', scope: 'x' }, 'other-key', 300, now);
    expect(verifyToken(t, KEY, now + 1)).toBeNull();
  });

  it('rejects a tampered payload', () => {
    const t = signToken({ sub: 'wl-1', scope: 'contracts:read' }, KEY, 300, now);
    const [h, , s] = t.split('.');
    const forgedPayload = Buffer.from(JSON.stringify({ sub: 'wl-1', scope: 'salaries:write', iat: now, exp: now + 300 })).toString('base64url');
    expect(verifyToken(`${h}.${forgedPayload}.${s}`, KEY, now + 1)).toBeNull();
  });

  it('rejects a malformed token', () => {
    expect(verifyToken('not.a.jwt', KEY, now)).toBeNull();
    expect(verifyToken('onlyonepart', KEY, now)).toBeNull();
  });
});
