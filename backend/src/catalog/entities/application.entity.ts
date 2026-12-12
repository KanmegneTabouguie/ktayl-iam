import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { Role } from './role.entity.js';

/** Access tier (network + sensitivity) — see docs/access-role-model.md §1. */
export type AppTier = 'public' | 'internal' | 'restricted';
export const APP_TIERS: AppTier[] = ['public', 'internal', 'restricted'];

/**
 * A governed application in the ktayl IS. The catalog is the SOURCE OF TRUTH for what
 * applications exist and which roles they have. Runtime enforcement is Authentik's
 * (`authentikAppRef` = the Authentik Application slug); this row is the governance record.
 */
@Entity('application')
export class Application {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 120, unique: true })
  name!: string;

  @Column({ type: 'varchar', length: 20 })
  tier!: AppTier;

  /** The Authentik Application slug this governs (the enforcement object). */
  @Column({ name: 'authentik_app_ref', type: 'varchar', length: 160 })
  authentikAppRef!: string;

  /**
   * IGA-08/S038 (ADR-019) — the bound Authentik **PolicyBinding id** for this app's tier policy
   * (null = not bound). Lets reconcile detect binding drift without re-deriving it each pass.
   */
  @Column({ name: 'authentik_policy_ref', type: 'varchar', length: 160, nullable: true })
  authentikPolicyRef!: string | null;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  /**
   * IGA-04 (ADR-023) — outbound SCIM 2.0 provisioning. When enabled with a base URL, the platform
   * fans provisioning out to this app's own user table (joiner create / leaver deactivate). The bearer
   * token is NOT stored here — it's a config/secret (`SCIM_TOKEN_<SLUG>`, default `SCIM_TOKEN`; T33).
   * Blank/false → the app is Authentik-group-only (no SCIM, no regression).
   */
  @Column({ name: 'scim_enabled', type: 'boolean', default: false })
  scimEnabled!: boolean;

  /** The app's SCIM 2.0 service base (e.g. `https://app/scim/v2`); null = not SCIM-provisioned. */
  @Column({ name: 'scim_base_url', type: 'varchar', length: 300, nullable: true })
  scimBaseUrl!: string | null;

  @OneToMany(() => Role, (role) => role.application)
  roles!: Relation<Role[]>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
