import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
  UpdateDateColumn,
} from 'typeorm';
import { Application } from './application.entity.js';

/**
 * A role within an application, mapped to a named Authentik group (`authentikGroupRef`).
 * AC-4: a role MUST have an `owner` (the approver #2 in the dual-approval workflow) — the
 * column is NOT NULL, so a role can never exist (and therefore never be requested) ownerless.
 */
@Entity('role')
@Index('uq_role_app_name', ['application', 'name'], { unique: true })
export class Role {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Application, (app) => app.roles, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'application_id' })
  application!: Relation<Application>;

  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  /**
   * ADR-026 — the role's **business code** (unique, human-readable): the standardized nomenclature
   * `ktayl-<scope>-<app>-<role>`. An addressable key for search + request (alongside the UUID `id` and the
   * per-app `name`). Nullable only for pre-standard legacy rows; new roles always get one.
   */
  @Column({ type: 'varchar', length: 200, nullable: true, unique: true })
  code!: string | null;

  /** ADR-026 — geographic / organizational scope (`global` or an ISO-3166 country / BU code) → multi-country. */
  @Column({ type: 'varchar', length: 40, default: 'global' })
  scope!: string;

  /**
   * ADR-029 — access level on the application: `read` (consult only) or `write` (mutating actions).
   * Governance dimension; the target app enforces it (scope for scope-based apps, group/role for others).
   */
  @Column({ name: 'access_level', type: 'varchar', length: 10, default: 'read' })
  accessLevel!: 'read' | 'write';

  /** The role owner — matricule of the person who approves grants of this role (approver #2). */
  @Column({ type: 'varchar', length: 32 })
  owner!: string;

  /** The named Authentik group this role provisions membership into (written by S005). */
  @Column({ name: 'authentik_group_ref', type: 'varchar', length: 160 })
  authentikGroupRef!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  /**
   * IGA-07 / S031 (ADR-018) — this role is **privileged/JIT**: never granted standing, only
   * *activated* for a bounded window. Default false → a normal role is unaffected.
   */
  @Column({ type: 'boolean', default: false })
  privileged!: boolean;

  /** Hard cap (hours) on an activation window; null for a non-privileged role. */
  @Column({ name: 'activation_max_hours', type: 'int', nullable: true })
  activationMaxHours!: number | null;

  /** Gate activation behind the four-eyes approver resolution (ADR-007). */
  @Column({ name: 'activation_requires_approval', type: 'boolean', default: false })
  activationRequiresApproval!: boolean;

  /** Require a fresh step-up MFA at activation (an Authentik flow — ADR-019). */
  @Column({ name: 'activation_requires_mfa', type: 'boolean', default: false })
  activationRequiresMfa!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
