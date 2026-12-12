import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { WorkloadTokenGuard } from './workload-token.guard.js';

function ctx(authHeader?: string) {
  const req: any = { headers: authHeader ? { authorization: authHeader } : {} };
  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => ({}),
    getClass: () => ({}),
    _req: req,
  } as any;
}

function build(opts: { required?: string; claims?: any }) {
  const reflector = { getAllAndOverride: () => opts.required };
  const workload = { verify: vi.fn(() => opts.claims ?? null) };
  const audit = { record: vi.fn().mockResolvedValue(undefined) };
  const guard = new WorkloadTokenGuard(reflector as any, workload as any, audit as any);
  return { guard, audit, workload };
}

describe('WorkloadTokenGuard (S063)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('allows an in-scope valid token + attaches the principal', async () => {
    const { guard } = build({ required: 'contracts:read', claims: { sub: 'wl-1', scope: 'contracts:read contracts:list' } });
    const c = ctx('Bearer good.token.sig');
    expect(await guard.canActivate(c)).toBe(true);
    expect(c._req.workload).toEqual({ sub: 'wl-1', scopes: ['contracts:read', 'contracts:list'] });
  });

  it('denies (403) + audits when the token lacks the required scope (out_of_scope)', async () => {
    const { guard, audit } = build({ required: 'salaries:write', claims: { sub: 'wl-1', scope: 'contracts:read' } });
    await expect(guard.canActivate(ctx('Bearer t'))).rejects.toThrow(ForbiddenException);
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'workload.denied', detail: expect.objectContaining({ reason: 'out_of_scope' }) }),
    );
  });

  it('rejects (401) + audits a missing token', async () => {
    const { guard, audit } = build({ required: 'contracts:read' });
    await expect(guard.canActivate(ctx())).rejects.toThrow(UnauthorizedException);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ detail: expect.objectContaining({ reason: 'no_token' }) }));
  });

  it('rejects (401) + audits an invalid/expired token (verify → null)', async () => {
    const { guard, audit } = build({ required: 'contracts:read', claims: null });
    await expect(guard.canActivate(ctx('Bearer expired'))).rejects.toThrow(UnauthorizedException);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ detail: expect.objectContaining({ reason: 'invalid_token' }) }));
  });
});
