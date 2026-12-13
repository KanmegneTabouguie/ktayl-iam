import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppConfig } from '../config/configuration.js';

/**
 * Odoo HR adapter (AC-2) — the manager source of truth (JSON-RPC, no new dependency). Resolves a person's
 * manager by reading `hr.employee.parent_id` (Manager), keyed on the matricule field (default
 * `identification_id`; Odoo has no `employee_number`). Read-only. If Odoo isn't configured/reachable or the
 * chain can't be resolved it returns `null`, and the resolver falls back (AC-4) — HR is never bypassed by
 * trusting caller-supplied data (AC-3). (Replaced the ERPNext REST adapter — ADR-028, 2026-12.)
 */
@Injectable()
export class HrClient {
  private readonly log = new Logger(HrClient.name);
  private readonly base: string;
  private readonly db: string;
  private readonly username: string;
  private readonly apiKey: string;
  private readonly matriculeField: string;
  private uid: number | null = null;

  constructor(config: ConfigService) {
    const d = config.get<AppConfig['directory']>('directory')!;
    this.base = d.odooUrl.replace(/\/$/, '');
    this.db = d.odooDb;
    this.username = d.odooUsername;
    this.apiKey = d.odooApiKey;
    this.matriculeField = d.odooMatriculeField;
  }

  get configured(): boolean {
    return Boolean(this.base && this.db && this.username && this.apiKey);
  }

  /** One Odoo JSON-RPC call (`service`/`method`/`args`). Throws on transport or Odoo-level error. */
  private async rpc<T>(service: string, method: string, args: unknown[]): Promise<T> {
    const res = await fetch(`${this.base}/jsonrpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', method: 'call', params: { service, method, args } }),
    });
    if (!res.ok) throw new Error(`Odoo JSON-RPC ${service}.${method} → ${res.status}`);
    const body = (await res.json()) as { result?: T; error?: { data?: { message?: string } } };
    if (body.error) throw new Error(`Odoo ${service}.${method}: ${body.error.data?.message ?? 'error'}`);
    return body.result as T;
  }

  /** Authenticate once (cached uid) → the uid used to sign every `execute_kw`. */
  private async authenticate(): Promise<number> {
    if (this.uid) return this.uid;
    const uid = await this.rpc<number | false>('common', 'authenticate', [
      this.db,
      this.username,
      this.apiKey,
      {},
    ]);
    if (!uid) throw new Error('Odoo authenticate returned no uid (bad db/username/api-key)');
    this.uid = uid;
    return uid;
  }

  /** `hr.employee` search_read helper (first match only). */
  private async searchRead<T>(domain: unknown[], fields: string[]): Promise<T[]> {
    const uid = await this.authenticate();
    return this.rpc<T[]>('object', 'execute_kw', [
      this.db,
      uid,
      this.apiKey,
      'hr.employee',
      'search_read',
      [domain],
      { fields, limit: 1 },
    ]);
  }

  /**
   * Resolve the matricule of `matricule`'s manager from HR, or `null` if HR is unavailable or the person /
   * their manager / a manager matricule can't be found. `parent_id` is Odoo's `[id, name]` Many2one.
   */
  async getManagerMatricule(matricule: string): Promise<string | null> {
    if (!this.configured) return null;
    try {
      const emp = await this.searchRead<{ parent_id: [number, string] | false }>(
        [[this.matriculeField, '=', matricule]],
        ['parent_id'],
      );
      const parent = emp[0]?.parent_id;
      if (!parent) return null;
      const mgr = await this.searchRead<Record<string, string | false>>(
        [['id', '=', parent[0]]],
        [this.matriculeField],
      );
      return (mgr[0]?.[this.matriculeField] as string) || null;
    } catch (e) {
      this.log.warn(`HR manager lookup failed for ${matricule}: ${(e as Error).message}`);
      return null;
    }
  }
}
