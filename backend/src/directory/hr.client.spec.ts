import { describe, it, expect, vi, afterEach } from 'vitest';
import { HrClient } from './hr.client.js';

function client(creds: boolean) {
  const config = {
    get: () => ({
      odooUrl: 'https://erp.example',
      odooDb: 'odoo',
      odooUsername: 'admin',
      odooApiKey: creds ? 'api-key' : '',
      odooMatriculeField: 'identification_id',
    }),
  };
  return new HrClient(config as any);
}
const ok = (result: unknown) => ({ ok: true, json: async () => ({ jsonrpc: '2.0', result }) });

afterEach(() => vi.unstubAllGlobals());

describe('HrClient (Odoo JSON-RPC)', () => {
  it('is not configured without an API key → returns null and makes no call', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const c = client(false);
    expect(c.configured).toBe(false);
    expect(await c.getManagerMatricule('900011')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('resolves the manager matricule via parent_id (authenticate → emp → manager)', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(ok(7)) // common.authenticate → uid
      .mockResolvedValueOnce(ok([{ parent_id: [10, 'Boss'] }])) // hr.employee of 900011
      .mockResolvedValueOnce(ok([{ identification_id: '900010' }])); // the manager (id=10)
    vi.stubGlobal('fetch', fetchMock);
    expect(await client(true).getManagerMatricule('900011')).toBe('900010');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('returns null when the employee has no manager (parent_id false)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(ok(7)).mockResolvedValueOnce(ok([{ parent_id: false }])));
    expect(await client(true).getManagerMatricule('900011')).toBeNull();
  });

  it('returns null (graceful) when Odoo errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 503, json: async () => ({}) }));
    expect(await client(true).getManagerMatricule('900011')).toBeNull();
  });

  it('returns null (graceful) on an Odoo-level JSON-RPC error body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ error: { data: { message: 'Access Denied' } } }) }),
    );
    expect(await client(true).getManagerMatricule('900011')).toBeNull();
  });
});
