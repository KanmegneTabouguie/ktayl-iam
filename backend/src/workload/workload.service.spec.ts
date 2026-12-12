import { describe, it, expect, vi, beforeEach } from 'vitest';
import { WorkloadService } from './workload.service.js';
import { hashSecret, verifyToken } from './workload-crypto.js';

const KEY = 'spec-signing-key';

function build(opts: { account?: any; signingKey?: string }) {
  const accounts = {
    findOneByOrFail: vi.fn(async () => opts.account),
    findOne: vi.fn(async () => opts.account ?? null),
    save: vi.fn(async (v: any) => v),
  };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const config = {
    get: () => ({ signingKey: opts.signingKey ?? KEY, ttlSeconds: 300 }),
  };
  const svc = new WorkloadService(accounts as any, audit as any, config as any);
  return { svc, accounts, audit };
}

const activeAccount = (over: Partial<any> = {}) => ({
  id: 'sa-1',
  name: 'ktayl-qa-finance',
  status: 'active',
  scopes: ['contracts:read', 'contracts:list'],
  workloadClientId: 'wl-ktayl-qa-finance-abcd',
  workloadClientSecretHash: hashSecret('s3cret'),
  ...over,
});

describe('WorkloadService (S062)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mintCredential returns the secret once + stores only a hash + audits', async () => {
    const account = activeAccount({ workloadClientId: null, workloadClientSecretHash: null });
    const { svc, accounts, audit } = build({ account });
    const { clientId, clientSecret } = await svc.mintCredential('sa-1', 'admin1');
    expect(clientId).toMatch(/^wl-ktayl-qa-finance-/);
    expect(clientSecret.length).toBeGreaterThan(20);
    const saved = accounts.save.mock.calls.at(-1)![0];
    expect(saved.workloadClientSecretHash).not.toContain(clientSecret); // only the hash
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'workload.credential_minted', actor: 'admin1' }));
  });

  it('issueToken signs a verifiable token carrying the granted scopes', async () => {
    const { svc } = build({ account: activeAccount() });
    const t = await svc.issueToken('wl-ktayl-qa-finance-abcd', 's3cret');
    expect(t.token_type).toBe('Bearer');
    expect(t.scope).toBe('contracts:read contracts:list');
    const claims = verifyToken(t.access_token, KEY, Math.floor(Date.now() / 1000) + 1);
    expect(claims?.scope).toBe('contracts:read contracts:list');
  });

  it('down-scopes to granted ∩ requested (least-privilege)', async () => {
    const { svc } = build({ account: activeAccount() });
    const t = await svc.issueToken('wl-ktayl-qa-finance-abcd', 's3cret', 'contracts:read salaries:write');
    expect(t.scope).toBe('contracts:read'); // salaries:write is not granted → dropped
  });

  it('rejects a wrong secret with 401 (invalid_client)', async () => {
    const { svc } = build({ account: activeAccount() });
    await expect(svc.issueToken('wl-ktayl-qa-finance-abcd', 'wrong')).rejects.toThrow(/invalid_client/);
  });

  it('rejects an unknown client with 401', async () => {
    const { svc } = build({ account: null });
    await expect(svc.issueToken('nobody', 'x')).rejects.toThrow(/invalid_client/);
  });

  it('rejects a disabled (non-active) account with 401', async () => {
    const { svc } = build({ account: activeAccount({ status: 'disabled' }) });
    await expect(svc.issueToken('wl-ktayl-qa-finance-abcd', 's3cret')).rejects.toThrow(/invalid_client/);
  });

  it('is fail-closed: a blank signing key disables issuance (503) and verification (null)', async () => {
    const { svc } = build({ account: activeAccount(), signingKey: '' });
    expect(svc.enabled).toBe(false);
    await expect(svc.issueToken('wl-ktayl-qa-finance-abcd', 's3cret')).rejects.toThrow(/not enabled/);
    expect(svc.verify('any.token.here')).toBeNull();
  });

  it('setPolicy dedupes + sorts scopes, nulls a blank purpose, and audits', async () => {
    const account = activeAccount({ scopes: [] });
    const { svc, accounts, audit } = build({ account });
    await svc.setPolicy('sa-1', { scopes: ['contracts:read', 'contracts:read', 'a:b'], purpose: '   ' }, 'admin1');
    const saved = accounts.save.mock.calls.at(-1)![0];
    expect(saved.scopes).toEqual(['a:b', 'contracts:read']); // deduped + sorted
    expect(saved.purpose).toBeNull();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'workload.policy_updated', actor: 'admin1' }));
  });
});
