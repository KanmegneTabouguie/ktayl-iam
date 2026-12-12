import { describe, it, expect } from 'vitest';
import { buildRoleGroupRef, parseRoleGroupRef, isStandardRoleGroupRef } from './role-naming.js';

describe('role-naming standard (ADR-026)', () => {
  it('builds ktayl-<scope>-<app>-<role> (global default)', () => {
    expect(buildRoleGroupRef({ scope: 'global', app: 'kargo', role: 'admin' })).toBe('ktayl-global-kargo-admin');
    expect(buildRoleGroupRef({ scope: 'fr', app: 'core', role: 'underwriter' })).toBe('ktayl-fr-core-underwriter');
    expect(buildRoleGroupRef({ scope: 'de', app: 'core', role: 'finance-officer' })).toBe(
      'ktayl-de-core-finance-officer',
    );
  });

  it('lowercases the scope + rejects non-kebab app/role and bad scope', () => {
    expect(buildRoleGroupRef({ scope: 'FR', app: 'core', role: 'underwriter' })).toBe('ktayl-fr-core-underwriter');
    expect(() => buildRoleGroupRef({ scope: 'global', app: 'Core', role: 'admin' })).toThrow(/kebab/);
    expect(() => buildRoleGroupRef({ scope: 'global', app: 'core', role: 'Admin User' })).toThrow(/kebab/);
    expect(() => buildRoleGroupRef({ scope: 'toolongscope', app: 'core', role: 'admin' })).toThrow(/scope/);
  });

  it('is parseable (slice by country / by role)', () => {
    expect(parseRoleGroupRef('ktayl-fr-core-underwriter')).toMatchObject({ scope: 'fr', app: 'core' });
    expect(parseRoleGroupRef('not-standard')).toBeNull();
  });

  it('recognises standard vs legacy refs', () => {
    expect(isStandardRoleGroupRef('ktayl-fr-core-underwriter')).toBe(true);
    expect(isStandardRoleGroupRef('ktayl-kargo-admin')).toBe(false); // legacy (no scope segment)
    expect(isStandardRoleGroupRef('Underwriting')).toBe(false); // app-dictated authority (business app)
  });
});
