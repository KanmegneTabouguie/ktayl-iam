import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** Lifecycle of a recertification review item. */
export type RecertificationStatus = 'pending' | 'certified' | 'revoked' | 'auto_revoked';

/**
 * IGA-03 / S050 (ADR-022) — a **review item** for one access due for its yearly recertification. Opened
 * automatically by the scheduler (S051) when an assignment reaches its anniversary, routed to the `reviewer`
 * (role owner). The reviewer **certifies** (resets the assignment clock) or **revokes**; an un-reviewed item
 * past the grace window is **auto-revoked** (S053, fail-safe).
 */
@Entity('recertification')
@Index('idx_recertification_status_due', ['status', 'dueAt'])
export class Recertification {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'assignment_id', type: 'uuid' })
  assignmentId!: string;

  /** The matricule who must decide (the role owner; fallback approver if unresolved). */
  @Column({ type: 'varchar', length: 32 })
  reviewer!: string;

  /** When the item was opened / became due. */
  @Column({ name: 'due_at', type: 'timestamptz' })
  dueAt!: Date;

  @Column({ type: 'varchar', length: 20, default: 'pending' })
  status!: RecertificationStatus;

  @Column({ name: 'decided_by', type: 'varchar', length: 32, nullable: true })
  decidedBy!: string | null;

  @Column({ name: 'decided_at', type: 'timestamptz', nullable: true })
  decidedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
