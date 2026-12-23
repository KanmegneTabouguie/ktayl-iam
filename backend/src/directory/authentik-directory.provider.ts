import { Injectable } from '@nestjs/common';
import { AuthentikClient } from './authentik.client.js';
import type {
  ConditionalAccessProvider,
  DirectoryCapabilities,
  DirectoryGroup,
  DirectoryProvider,
  DirectoryUser,
  DirectoryUserKind,
} from './directory-provider.port.js';

/**
 * Authentik adapter for the IdP ports (ADR-030). A thin anti-corruption wrapper around the existing
 * `AuthentikClient` — NO behaviour change; it only adapts the vendor surface to the vendor-neutral port
 * (consolidates the three `ensure*` methods behind `ensureUser(kind)`, renames `mintAppPassword` →
 * `mintServiceCredential`, drops the integer-pk return, and exposes Authentik's capability getters as the
 * `capabilities` descriptor). A future `EntraDirectoryProvider` implements the same ports against Graph.
 */
@Injectable()
export class AuthentikDirectoryProvider implements DirectoryProvider, ConditionalAccessProvider {
  constructor(private readonly client: AuthentikClient) {}

  get configured(): boolean {
    return this.client.configured;
  }

  get capabilities(): DirectoryCapabilities {
    return {
      setPassword: this.client.canSetPassword,
      recoveryLink: this.client.configured, // Authentik issues recovery links when configured
      serviceCredential: this.client.canProvision,
    };
  }

  // ── reads ───────────────────────────────────────────────────────────────────
  listUsers(): Promise<DirectoryUser[]> {
    return this.client.listUsers();
  }
  listGroups(): Promise<DirectoryGroup[]> {
    return this.client.listGroups();
  }
  userExists(username: string): Promise<boolean> {
    return this.client.userExists(username);
  }
  isActiveUser(username: string): Promise<boolean> {
    return this.client.isActiveUser(username);
  }
  getUserGroups(username: string): Promise<string[]> {
    return this.client.getUserGroups(username);
  }

  // ── user lifecycle ───────────────────────────────────────────────────────────
  async ensureUser(
    username: string,
    name: string,
    email: string | null,
    kind: DirectoryUserKind,
  ): Promise<void> {
    switch (kind) {
      case 'internal':
        await this.client.ensureUser(username, name, email);
        return;
      case 'external':
        await this.client.ensureExternalUser(username, name, email ?? '');
        return;
      case 'service':
        await this.client.ensureServiceAccount(username, name);
        return;
    }
  }
  disableUser(username: string): Promise<boolean> {
    return this.client.disableUser(username);
  }

  // ── group membership ─────────────────────────────────────────────────────────
  async ensureGroup(name: string): Promise<void> {
    await this.client.ensureGroup(name);
  }
  addUserToGroup(username: string, groupName: string): Promise<void> {
    return this.client.addUserToGroup(username, groupName);
  }
  removeUserFromGroup(username: string, groupName: string): Promise<void> {
    return this.client.removeUserFromGroup(username, groupName);
  }
  groupMemberUsernames(name: string): Promise<string[]> {
    return this.client.groupMemberUsernames(name);
  }

  // ── credentials ──────────────────────────────────────────────────────────────
  setPassword(username: string, password: string): Promise<boolean> {
    return this.client.setPassword(username, password);
  }
  createRecoveryLink(username: string): Promise<string | null> {
    return this.client.createRecoveryLink(username);
  }
  mintServiceCredential(username: string, identifier: string): Promise<string> {
    return this.client.mintAppPassword(username, identifier);
  }

  // ── conditional access (ADR-019) — opaque refs pass through ───────────────────
  getApplicationRef(slug: string): Promise<string | null> {
    return this.client.getApplicationPk(slug);
  }
  findPolicyBinding(appRef: string, policyRef: string): Promise<string | null> {
    return this.client.findPolicyBinding(appRef, policyRef);
  }
  bindPolicy(appRef: string, policyRef: string): Promise<string> {
    return this.client.bindPolicy(appRef, policyRef);
  }
  unbindPolicy(bindingId: string): Promise<void> {
    return this.client.unbindPolicy(bindingId);
  }
  listPolicyBindings(appRef: string): Promise<{ id: string; policy: string }[]> {
    return this.client.listPolicyBindings(appRef);
  }
  listMfaDevices(username: string): Promise<string[]> {
    return this.client.listMfaDevices(username);
  }
}
