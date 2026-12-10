import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Assignment } from '../../catalog/entities/assignment.entity.js';

/**
 * `pending`   — awaiting an activation gate (approval and/or step-up MFA, S033); nothing provisioned.
 * `active`    — a live, time-boxed window; the Authentik group membership exists until `expiresAt`.
 * `expired`   — the window closed; membership removed (by the S034 sweep).
 * `cancelled` — the user ended it early (S034) or a gate was denied (S033).
 */
export type ActivationStatus = 'pending' | 'active' | 'expired' | 'cancelled';

/**
 * IGA-07 / S032 (ADR-018) — a **Just-In-Time activation** of a privileged/eligible role for a bounded
 * window. An eligible user activates with a mandatory reason; a non-gated role provisions immediately and
 * sets `startedAt`/`expiresAt`; a gated role (approval/MFA) stays `pending` until S033 completes it. The
 * window's expiry is enforced by the scheduled sweep (S034), reusing the ADR-014 revocation path.
 */
@Entity('activation')
export class Activation {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** The eligible assignment being activated. */
  @ManyToOne(() => Assignment, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'assignment_id' })
  assignment!: Relation<Assignment>;

  @Column({ name: 'assignment_id', type: 'uuid' })
  assignmentId!: string;

  /** The user who activated — matricule (= the eligible holder). */
  @Column({ name: 'activated_by', type: 'varchar', length: 32 })
  activatedBy!: string;

  /** Mandatory reason (SEC-P4) — audit value. */
  @Column({ type: 'text' })
  reason!: string;

  /** The requested window length (hours ≤ the role's `activationMaxHours`); the expiry is derived from it. */
  @Column({ name: 'requested_hours', type: 'int' })
  requestedHours!: number;

  /** When the window opened (null while `pending`). */
  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt!: Date | null;

  /** When the window closes (null while `pending`); the S034 sweep revokes at this instant. */
  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt!: Date | null;

  @Column({ type: 'varchar', length: 20, default: 'pending' })
  status!: ActivationStatus;

  /** Set if the role requires an activation approval (ADR-007 four-eyes) — S033. */
  @Column({ name: 'approved_by', type: 'varchar', length: 32, nullable: true })
  approvedBy!: string | null;

  /** Set if the role requires a fresh step-up MFA (ADR-019) — S033. */
  @Column({ name: 'step_up_verified', type: 'boolean', default: false })
  stepUpVerified!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
