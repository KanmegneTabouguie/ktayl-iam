import { describe, it, expect, vi } from 'vitest';
import { ConditionalAccessService } from './conditional-access.service.js';

function build(ca: { restrictedPolicy?: string; internalPolicy?: string } = {}) {
  const cfg = { restrictedPolicy: '', internalPolicy: '', ...ca };
  const config = { get: vi.fn(() => cfg) };
  const authentik = {
    getApplicationPk: vi.fn(async () => 'app-pk-1'),
    bindPolicy: vi.fn(async () => 'binding-1'),
  };
  const svc = new ConditionalAccessService(config as any, authentik as any);
  return { svc, authentik };
}

describe('ConditionalAccessService — S038 tier→policy resolution (IGA-08, ADR-019)', () => {
  it('public tier needs no policy', () => {
    const { svc } = build({ restrictedPolicy: 'mfa-policy' });
    expect(svc.resolvePolicyForTier('public')).toBeNull();
  });

  it('internal tier resolves to the configured internal policy, or null when blank', () => {
    expect(build({ internalPolicy: 'baseline' }).svc.resolvePolicyForTier('internal')).toBe('baseline');
    expect(build({}).svc.resolvePolicyForTier('internal')).toBeNull();
  });

  it('restricted tier resolves to the configured MFA policy', () => {
    const { svc } = build({ restrictedPolicy: 'mfa-policy' });
    expect(svc.resolvePolicyForTier('restricted')).toBe('mfa-policy');
  });

  it('FAIL-SAFE: a restricted tier with no configured policy THROWS (never silent no-MFA, SEC-C2)', () => {
    const { svc } = build({ restrictedPolicy: '' });
    expect(() => svc.resolvePolicyForTier('restricted')).toThrowError(/CA_RESTRICTED_POLICY|SEC-C2/);
  });
});

describe('ConditionalAccessService — S038 bindForApp', () => {
  it('binds the restricted-tier policy to the app and returns the binding id', async () => {
    const { svc, authentik } = build({ restrictedPolicy: 'mfa-policy' });
    const id = await svc.bindForApp('grafana', 'restricted');
    expect(id).toBe('binding-1');
    expect(authentik.getApplicationPk).toHaveBeenCalledWith('grafana');
    expect(authentik.bindPolicy).toHaveBeenCalledWith('app-pk-1', 'mfa-policy');
  });

  it('does nothing (null) for a tier that needs no policy — no Authentik calls', async () => {
    const { svc, authentik } = build({ restrictedPolicy: 'mfa-policy' });
    expect(await svc.bindForApp('homer', 'public')).toBeNull();
    expect(authentik.getApplicationPk).not.toHaveBeenCalled();
    expect(authentik.bindPolicy).not.toHaveBeenCalled();
  });

  it('throws when the Authentik application is unknown', async () => {
    const { svc, authentik } = build({ restrictedPolicy: 'mfa-policy' });
    authentik.getApplicationPk.mockResolvedValueOnce(null as any);
    await expect(svc.bindForApp('ghost', 'restricted')).rejects.toThrowError(/not found/);
  });

  it('propagates the fail-safe throw for a restricted app with no configured policy', async () => {
    const { svc, authentik } = build({ restrictedPolicy: '' });
    await expect(svc.bindForApp('grafana', 'restricted')).rejects.toThrowError(/CA_RESTRICTED_POLICY|SEC-C2/);
    expect(authentik.getApplicationPk).not.toHaveBeenCalled();
  });
});
