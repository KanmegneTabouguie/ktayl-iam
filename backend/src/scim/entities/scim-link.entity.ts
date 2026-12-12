import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';

/**
 * IGA-04 / S055 (ADR-023) — the connector state for one (application, user) under outbound SCIM 2.0.
 * It records the **remote external id** (the handle to patch/deactivate the right remote resource) and
 * the provisioning status, which is what makes pushes **idempotent** and the reconcile possible. A
 * governed grant is never rolled back by a SCIM failure — a failed push lands the link in `error`
 * (with the message) and the hourly reconcile re-applies it (SEC-SC2).
 */
export type ScimLinkStatus = 'active' | 'deprovisioned' | 'error';
export const SCIM_LINK_STATUSES: ScimLinkStatus[] = ['active', 'deprovisioned', 'error'];

@Entity('scim_link')
@Unique('uq_scim_link_app_user', ['applicationId', 'userId'])
@Index('idx_scim_link_status', ['status'])
export class ScimLink {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** The target SCIM-enabled application. */
  @Column({ name: 'application_id', type: 'uuid' })
  applicationId!: string;

  /** The governed user (matricule). */
  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId!: string;

  /** The remote SCIM user id (the handle for PATCH/deactivate); null until first created. */
  @Column({ name: 'external_id', type: 'varchar', length: 200, nullable: true })
  externalId!: string | null;

  @Column({ type: 'varchar', length: 20, default: 'active' })
  status!: ScimLinkStatus;

  @Column({ name: 'last_synced_at', type: 'timestamptz', nullable: true })
  lastSyncedAt!: Date | null;

  /** The last failure message (fail-safe trail); null on success. */
  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError!: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
