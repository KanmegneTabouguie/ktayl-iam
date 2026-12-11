import { describe, it, expect, vi, afterEach } from 'vitest';
import { ScimClient, type ScimTarget } from './scim.client.js';

const T: ScimTarget = { baseUrl: 'https://app.example/scim/v2', token: 'tok' };
const ok = (body: unknown, status = 200) => ({
  ok: true,
  status,
  json: async () => body,
  text: async () => JSON.stringify(body),
});
const fail = (status: number) => ({ ok: false, status, json: async () => ({}), text: async () => 'err' });

afterEach(() => vi.unstubAllGlobals());

describe('ScimClient (SCIM 2.0 /Users)', () => {
  it('configured() needs both base URL and token', () => {
    const c = new ScimClient();
    expect(c.configured(T)).toBe(true);
    expect(c.configured({ baseUrl: '', token: 'x' })).toBe(false);
    expect(c.configured({ baseUrl: 'x', token: '' })).toBe(false);
  });

  it('findUserByUserName returns the mapped user, filtering by userName eq', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      ok({ totalResults: 1, Resources: [{ id: 'ext-1', userName: '900001', active: true }] }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const u = await new ScimClient().findUserByUserName(T, '900001');
    expect(u).toEqual({ id: 'ext-1', userName: '900001', active: true });
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain('/Users?filter=');
    expect(decodeURIComponent(url)).toContain('userName eq "900001"');
  });

  it('findUserByUserName returns null (not throw) when absent', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(ok({ totalResults: 0, Resources: [] })));
    expect(await new ScimClient().findUserByUserName(T, 'nobody')).toBeNull();
  });

  it('createUser POSTs the core schema + active:true and returns the external id', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(ok({ id: 'ext-9', userName: '900009', active: true }, 201));
    vi.stubGlobal('fetch', fetchMock);
    const u = await new ScimClient().createUser(T, { userName: '900009', name: 'Jane', email: 'j@x' });
    expect(u.id).toBe('ext-9');
    const [, opts] = fetchMock.mock.calls[0];
    expect(opts.method).toBe('POST');
    const body = JSON.parse(opts.body);
    expect(body.schemas).toContain('urn:ietf:params:scim:schemas:core:2.0:User');
    expect(body.active).toBe(true);
    expect(body.userName).toBe('900009');
    expect(body.emails[0].value).toBe('j@x');
  });

  it('setActive PATCHes a PatchOp replace of active', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(ok({}, 200));
    vi.stubGlobal('fetch', fetchMock);
    await new ScimClient().setActive(T, 'ext-9', false);
    const [url, opts] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/Users/ext-9');
    expect(opts.method).toBe('PATCH');
    const body = JSON.parse(opts.body);
    expect(body.schemas).toContain('urn:ietf:params:scim:api:messages:2.0:PatchOp');
    expect(body.Operations[0]).toEqual({ op: 'replace', path: 'active', value: false });
  });

  it('listActiveUsers pages until totalResults is covered', async () => {
    const page1 = { totalResults: 3, Resources: [{ id: 'a', userName: '1' }, { id: 'b', userName: '2' }] };
    const page2 = { totalResults: 3, Resources: [{ id: 'c', userName: '3' }] };
    const fetchMock = vi.fn().mockResolvedValueOnce(ok(page1)).mockResolvedValueOnce(ok(page2));
    vi.stubGlobal('fetch', fetchMock);
    const users = await new ScimClient().listActiveUsers(T);
    expect(users.map((u) => u.id)).toEqual(['a', 'b', 'c']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('surfaces a non-2xx as a typed error (never a silent success)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(fail(500)));
    await expect(new ScimClient().createUser(T, { userName: 'x' })).rejects.toThrow(/SCIM POST .* 500/);
  });
});
