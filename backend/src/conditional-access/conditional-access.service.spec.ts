import { describe, it, expect, vi } from 'vitest';
import { ConditionalAccessService } from './conditional-access.service.js';

function makeApp(over: Record<string, unknown> = {}) {
  return {
    id: 'app-1',
    name: 'Grafana',
    tier: 'restricted',
    authentikAppRef: 'grafana',
    authentikPolicyRef: null,
    ...over,
  } as any;
}

function build(
  ca: { restrictedPolicy?: string; internalPolicy?: string } = {},
  ak: Record<string, any> = {},
) {
  const cfg = { restrictedPolicy: '', internalPolicy: '', ...ca };
  const config = { get: vi.fn((k: string) => (k === 'oidc' ? { adminGroup: 'admins' } : cfg)) };
  const authentik = {
    configured: true,
    getApplicationRef: vi.fn(async () => 'app-pk-1'),
    findPolicyBinding: vi.fn(async () => null),
    bindPolicy: vi.fn(async () => 'binding-1'),
    unbindPolicy: vi.fn(async () => {}),
    listUsers: vi.fn(async () => []),
    listMfaDevices: vi.fn(async () => []),
    ...ak,
  };
  const apps = { find: vi.fn(async () => []), findOne: vi.fn(async () => null), save: vi.fn(async (a: any) => a) };
  const audit = { record: vi.fn(async () => {}) };
  const svc = new ConditionalAccessService(config as any, authentik as any, authentik as any, apps as any, audit as any);
  return { svc, authentik, apps, audit };
}

describe('ConditionalAccessService — S038 tier→policy resolution (IGA-08, ADR-019)', () => {
  it('public tier needs no policy', () => {
    expect(build({ restrictedPolicy: 'mfa' }).svc.resolvePolicyForTier('public')).toBeNull();
  });

  it('internal tier resolves to the configured internal policy, or null when blank', () => {
    expect(build({ internalPolicy: 'baseline' }).svc.resolvePolicyForTier('internal')).toBe('baseline');
    expect(build({}).svc.resolvePolicyForTier('internal')).toBeNull();
  });

  it('restricted tier resolves to the configured MFA policy', () => {
    expect(build({ restrictedPolicy: 'mfa' }).svc.resolvePolicyForTier('restricted')).toBe('mfa');
  });

  it('FAIL-SAFE: a restricted tier with no configured policy THROWS (never silent no-MFA, SEC-C2)', () => {
    expect(() => build({ restrictedPolicy: '' }).svc.resolvePolicyForTier('restricted')).toThrowError(
      /CA_RESTRICTED_POLICY|SEC-C2/,
    );
  });
});

describe('ConditionalAccessService — S038 bindForApp (stateless primitive)', () => {
  it('binds the restricted-tier policy to the app and returns the binding id', async () => {
    const { svc, authentik } = build({ restrictedPolicy: 'mfa' });
    expect(await svc.bindForApp('grafana', 'restricted')).toBe('binding-1');
    expect(authentik.bindPolicy).toHaveBeenCalledWith('app-pk-1', 'mfa');
  });

  it('does nothing (null) for a tier that needs no policy — no Authentik calls', async () => {
    const { svc, authentik } = build({ restrictedPolicy: 'mfa' });
    expect(await svc.bindForApp('homer', 'public')).toBeNull();
    expect(authentik.getApplicationRef).not.toHaveBeenCalled();
  });
});

describe('ConditionalAccessService — S039 ensureBound (stateful, drift-healing)', () => {
  it('binds a restricted app whose required policy is MISSING → drift corrected + ref persisted + audited', async () => {
    const { svc, authentik, apps, audit } = build({ restrictedPolicy: 'mfa' });
    const app = makeApp();
    const r = await svc.ensureBound(app);
    expect(r).toMatchObject({ action: 'bound', drift: true });
    expect(authentik.bindPolicy).toHaveBeenCalledWith('app-pk-1', 'mfa');
    expect(app.authentikPolicyRef).toBe('binding-1');
    expect(apps.save).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'conditional_access.bound' }));
  });

  it('is a no-op when the required binding already exists and the ref matches', async () => {
    const { svc, authentik, apps } = build(
      { restrictedPolicy: 'mfa' },
      { findPolicyBinding: vi.fn(async () => 'binding-1') },
    );
    const app = makeApp({ authentikPolicyRef: 'binding-1' });
    const r = await svc.ensureBound(app);
    expect(r).toMatchObject({ action: 'noop', drift: false });
    expect(authentik.bindPolicy).not.toHaveBeenCalled();
    expect(apps.save).not.toHaveBeenCalled();
  });

  it('unbinds a stale ref when the tier no longer needs a policy (downgrade cleanup)', async () => {
    const { svc, authentik, apps, audit } = build({ restrictedPolicy: 'mfa' });
    const app = makeApp({ tier: 'public', authentikPolicyRef: 'binding-old' });
    const r = await svc.ensureBound(app);
    expect(r).toMatchObject({ action: 'unbound', drift: true });
    expect(authentik.unbindPolicy).toHaveBeenCalledWith('binding-old');
    expect(app.authentikPolicyRef).toBeNull();
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'conditional_access.unbound' }));
  });

  it('FAIL-SAFE: a misconfigured restricted app is reported + audited, NEVER unbound', async () => {
    const { svc, authentik, apps, audit } = build({ restrictedPolicy: '' });
    const app = makeApp({ authentikPolicyRef: 'binding-1' });
    const r = await svc.ensureBound(app);
    expect(r).toMatchObject({ action: 'error', drift: true });
    expect(authentik.unbindPolicy).not.toHaveBeenCalled();
    expect(app.authentikPolicyRef).toBe('binding-1'); // protection left intact
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'conditional_access.misconfigured' }));
  });

  it('skips cleanly when Authentik is not configured (degraded env)', async () => {
    const { svc, authentik } = build({ restrictedPolicy: 'mfa' }, { configured: false });
    expect(await svc.ensureBound(makeApp())).toMatchObject({ action: 'skipped', drift: false });
    expect(authentik.getApplicationRef).not.toHaveBeenCalled();
  });

  it('reports app-missing when the Authentik application is unknown', async () => {
    const { svc } = build({ restrictedPolicy: 'mfa' }, { getApplicationRef: vi.fn(async () => null) });
    expect(await svc.ensureBound(makeApp())).toMatchObject({ action: 'app-missing', drift: true });
  });
});

describe('ConditionalAccessService — S039 reconcileBindings', () => {
  it('iterates all apps and tallies drift + errors', async () => {
    const { svc, apps } = build(
      { restrictedPolicy: 'mfa' },
      { findPolicyBinding: vi.fn(async () => null) }, // every restricted app is missing its binding → drift
    );
    apps.find.mockResolvedValueOnce([
      makeApp({ id: 'a1', tier: 'restricted' }),
      makeApp({ id: 'a2', tier: 'public', authentikPolicyRef: null }), // noop
    ] as any);
    const r = await svc.reconcileBindings();
    expect(r).toMatchObject({ checked: 2, drift: 1, errors: 0 });
  });

  it('is a no-op when Authentik is not configured', async () => {
    const { svc, apps } = build({ restrictedPolicy: 'mfa' }, { configured: false });
    expect(await svc.reconcileBindings()).toMatchObject({ checked: 0, drift: 0, errors: 0 });
    expect(apps.find).not.toHaveBeenCalled();
  });
});

describe('ConditionalAccessService — S041 admin MFA gap report (SEC-C3)', () => {
  const admins = [
    { username: 'a.one', isActive: true, groups: ['admins'] },
    { username: 'a.two', isActive: true, groups: ['admins'] },
    { username: 'emp', isActive: true, groups: ['Staff'] }, // not an admin → ignored
    { username: 'a.gone', isActive: false, groups: ['admins'] }, // inactive → ignored
  ];

  it('flags an admin with NO factor, and one with only a static (recovery) device; passes a TOTP admin', async () => {
    const { svc } = build(
      {},
      {
        listUsers: vi.fn(async () => admins),
        listMfaDevices: vi.fn(async (u: string) =>
          u === 'a.one' ? ['totp'] : u === 'a.two' ? ['static'] : [],
        ),
      },
    );
    const r = await svc.adminMfaGaps();
    expect(r.checked).toBe(2); // only the two active admins
    expect(r.gaps).toEqual(['a.two']); // a.one has TOTP; a.two has only static (not a 2nd factor)
  });

  it('flags every admin when none has a factor', async () => {
    const { svc } = build({}, { listUsers: vi.fn(async () => admins), listMfaDevices: vi.fn(async () => []) });
    expect((await svc.adminMfaGaps()).gaps).toEqual(['a.one', 'a.two']);
  });

  it('degrades to an empty report when Authentik is not configured', async () => {
    const { svc, authentik } = build({}, { configured: false });
    expect(await svc.adminMfaGaps()).toEqual({ checked: 0, gaps: [] });
    expect(authentik.listUsers).not.toHaveBeenCalled();
  });
});

describe('ConditionalAccessService — S043 tier-change governance + evidence', () => {
  it('changes the tier → audits (old/new) + re-binds (SEC-C5, no silent downgrade)', async () => {
    const { svc, apps, audit, authentik } = build({ restrictedPolicy: 'mfa' });
    apps.findOne.mockResolvedValueOnce(makeApp({ tier: 'internal' }) as any);
    const { app } = await svc.changeTier('app-1', 'restricted', 'admin1');
    expect(app.tier).toBe('restricted');
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'application.tier_changed', detail: expect.objectContaining({ old: 'internal', new: 'restricted' }) }),
    );
    expect(authentik.bindPolicy).toHaveBeenCalled(); // atomic re-bind to the new tier's policy
  });

  it('is a no-op audit-wise when the tier is unchanged (but still ensures the binding)', async () => {
    const { svc, apps, audit } = build({ restrictedPolicy: 'mfa' });
    apps.findOne.mockResolvedValueOnce(makeApp({ tier: 'restricted' }) as any);
    await svc.changeTier('app-1', 'restricted', 'admin1');
    expect(audit.record).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'application.tier_changed' }));
  });

  it('throws when the application is unknown', async () => {
    const { svc, apps } = build({ restrictedPolicy: 'mfa' });
    apps.findOne.mockResolvedValueOnce(null as any);
    await expect(svc.changeTier('ghost', 'restricted', 'admin1')).rejects.toThrowError(/not found/);
  });

  it('policyEvidence maps each tier to its enforcement + reflects the bound state', async () => {
    const { svc, apps } = build({ restrictedPolicy: 'mfa' });
    apps.find.mockResolvedValueOnce([
      makeApp({ name: 'Vault', tier: 'restricted', authentikPolicyRef: 'b1' }),
      makeApp({ name: 'Grafana', tier: 'restricted', authentikPolicyRef: null }),
      makeApp({ name: 'Backstage', tier: 'internal', authentikPolicyRef: null }),
      makeApp({ name: 'Homer', tier: 'public', authentikPolicyRef: null }),
    ] as any);
    const ev = await svc.policyEvidence();
    expect(ev).toEqual([
      { application: 'Vault', tier: 'restricted', enforcement: 'mfa-required', bound: true },
      { application: 'Grafana', tier: 'restricted', enforcement: 'mfa-required', bound: false },
      { application: 'Backstage', tier: 'internal', enforcement: 'authenticated', bound: false },
      { application: 'Homer', tier: 'public', enforcement: 'none', bound: false },
    ]);
  });
});
