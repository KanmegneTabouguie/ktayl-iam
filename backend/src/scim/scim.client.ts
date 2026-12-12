import { Injectable, Logger } from '@nestjs/common';

/**
 * IGA-04 / S056 (ADR-023) — a faithful **SCIM 2.0 `/Users` client** (RFC 7644). A pure, stateless adapter:
 * every call takes an explicit {@link ScimTarget} (base URL + bearer token) so the client has no config
 * coupling and is provable against a mock SCIM server. `ScimService` resolves the target per app (base URL
 * from the `application` row, token from config — `scimTokenFor`) and drives the joiner/leaver fan-out.
 *
 * Mirrors `AuthentikClient`: GET/POST/PATCH over fetch + bearer; a non-2xx surfaces as a typed Error (never a
 * silent success). Deactivation is `active:false` (PatchOp), never a hard DELETE (auditability — ADR-023).
 */
export interface ScimTarget {
  baseUrl: string;
  token: string;
}
export interface ScimUser {
  id: string;
  userName: string;
  active: boolean;
}
interface ScimResource {
  id?: string;
  userName?: string;
  active?: boolean;
}
interface ScimList {
  Resources?: ScimResource[];
  totalResults?: number;
}

const USER_SCHEMA = 'urn:ietf:params:scim:schemas:core:2.0:User';
const PATCHOP_SCHEMA = 'urn:ietf:params:scim:api:messages:2.0:PatchOp';
const PAGE = 100;

@Injectable()
export class ScimClient {
  private readonly log = new Logger(ScimClient.name);

  /** A target is usable only with BOTH a base URL and a token (config-gated; T33). */
  configured(t: ScimTarget): boolean {
    return Boolean(t.baseUrl && t.token);
  }

  /** Find a remote user by `userName` (the matricule/UPN), or null if absent (never throws on 0 results). */
  async findUserByUserName(t: ScimTarget, userName: string): Promise<ScimUser | null> {
    const filter = `userName eq "${userName.replace(/"/g, '')}"`;
    const data = await this.get<ScimList>(t, `/Users?filter=${encodeURIComponent(filter)}`);
    const r = (data.Resources ?? [])[0];
    return r ? toUser(r) : null;
  }

  /** Create an active remote user (SCIM core schema). Returns the created resource (with its external id). */
  async createUser(
    t: ScimTarget,
    input: { userName: string; name?: string | null; email?: string | null },
  ): Promise<ScimUser> {
    const body: Record<string, unknown> = {
      schemas: [USER_SCHEMA],
      userName: input.userName,
      active: true,
    };
    if (input.name) body.name = { formatted: input.name };
    if (input.email) body.emails = [{ value: input.email, primary: true }];
    const r = await this.send<ScimResource>(t, 'POST', '/Users', body);
    this.log.log(`SCIM created user "${input.userName}" (${r.id ?? '?'})`);
    return toUser(r);
  }

  /** Set a remote user's `active` flag (deactivate on leaver, reactivate on re-grant). Idempotent server-side. */
  async setActive(t: ScimTarget, externalId: string, active: boolean): Promise<void> {
    const body = {
      schemas: [PATCHOP_SCHEMA],
      Operations: [{ op: 'replace', path: 'active', value: active }],
    };
    await this.send(t, 'PATCH', `/Users/${encodeURIComponent(externalId)}`, body);
  }

  /** All currently-active remote users (paged) — the remote side of the reconcile comparison. */
  async listActiveUsers(t: ScimTarget): Promise<ScimUser[]> {
    const out: ScimUser[] = [];
    let startIndex = 1;
    for (;;) {
      const data = await this.get<ScimList>(
        t,
        `/Users?filter=${encodeURIComponent('active eq true')}&startIndex=${startIndex}&count=${PAGE}`,
      );
      const page = (data.Resources ?? []).map(toUser);
      out.push(...page);
      const total = Number(data.totalResults ?? out.length);
      if (page.length === 0 || out.length >= total) break;
      startIndex += PAGE;
    }
    return out;
  }

  private headers(t: ScimTarget, withBody = false): Record<string, string> {
    const h: Record<string, string> = {
      Authorization: `Bearer ${t.token}`,
      Accept: 'application/scim+json, application/json',
    };
    if (withBody) h['Content-Type'] = 'application/scim+json';
    return h;
  }

  private base(t: ScimTarget): string {
    return t.baseUrl.replace(/\/$/, '');
  }

  private async get<T>(t: ScimTarget, path: string): Promise<T> {
    const res = await fetch(`${this.base(t)}${path}`, { headers: this.headers(t) });
    if (!res.ok) throw new Error(`SCIM GET ${path} → ${res.status}`);
    return res.json() as Promise<T>;
  }

  private async send<T>(
    t: ScimTarget,
    method: 'POST' | 'PATCH',
    path: string,
    body: unknown,
  ): Promise<T> {
    const res = await fetch(`${this.base(t)}${path}`, {
      method,
      headers: this.headers(t, true),
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`SCIM ${method} ${path} → ${res.status} ${txt}`.trim());
    }
    return (res.status === 204 ? ({} as T) : ((await res.json()) as T));
  }
}

function toUser(r: ScimResource): ScimUser {
  return {
    id: String(r.id ?? ''),
    userName: String(r.userName ?? ''),
    active: r.active !== false, // SCIM default: absent → active
  };
}
