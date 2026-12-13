import { describe, it, expect } from 'vitest';
import {
  buildRoleGroupRef,
  parseRoleGroupRef,
  isStandardRoleGroupRef,
  roleCode,
  deriveAccessLevel,
} from './role-naming.js';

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

  it('ADR-029: roleCode encodes the access level as a -r/-w suffix', () => {
    expect(roleCode('fr', 'core', 'Underwriter', 'write')).toBe('ktayl-fr-core-underwriter-w');
    expect(roleCode('fr', 'core', 'Underwriter Viewer', 'read')).toBe('ktayl-fr-core-underwriter-viewer-r');
    expect(roleCode('global', 'grafana', 'Viewer')).toBe('ktayl-global-grafana-viewer'); // no access → no suffix
  });

  it('ADR-029: deriveAccessLevel reads read-ish names, else write', () => {
    expect(deriveAccessLevel('Viewer')).toBe('read');
    expect(deriveAccessLevel('Claims Read-Only')).toBe('read');
    expect(deriveAccessLevel('Lecteur')).toBe('read');
    expect(deriveAccessLevel('Underwriter')).toBe('write');
    expect(deriveAccessLevel('Admin')).toBe('write');
  });
});
