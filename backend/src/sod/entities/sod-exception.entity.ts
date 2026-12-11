import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** Lifecycle of a governed SoD exception. In force = `active` AND not past `expires_at`. */
export type SodExceptionStatus = 'pending' | 'active' | 'expired' | 'denied';

/**
 * IGA-05 / S046 (ADR-021) — a **governed exception** that permits a specific user to hold a specific toxic
 * role pair despite the SoD rule. It is **time-boxed** (`expires_at`, set on approval) and **justified**;
 * approved by a security/governance approver who is **not** the user (four-eyes, no self-approval, T23).
 * An **in-force** exception (`active` + not expired) suppresses the conflict at grant (S045) and in the scan (S047).
 */
@Entity('sod_exception')
@Index('idx_sod_exception_user_status', ['userId', 'status'])
export class SodException {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** The matricule the exception is for (the holder of the conflicting pair). */
  @Column({ name: 'user_id', type: 'varchar', length: 32 })
  userId!: string;

  @Column({ name: 'rule_id', type: 'uuid' })
  ruleId!: string;

  /** Why the conflict is accepted — mandatory, audit/evidence. */
  @Column({ type: 'text' })
  justification!: string;

  @Column({ type: 'varchar', length: 20, default: 'pending' })
  status!: SodExceptionStatus;

  @Column({ name: 'requested_by', type: 'varchar', length: 32 })
  requestedBy!: string;

  @Column({ name: 'approved_by', type: 'varchar', length: 32, nullable: true })
  approvedBy!: string | null;

  /** Hard expiry — set on approval (mandatory, time-boxed). */
  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
