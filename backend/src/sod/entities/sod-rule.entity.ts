import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** Severity of a Segregation-of-Duties conflict (drives the violation report ordering). */
export type SodSeverity = 'low' | 'medium' | 'high';
export const SOD_SEVERITIES: SodSeverity[] = ['low', 'medium', 'high'];

/**
 * IGA-05 / S044 (ADR-021) — a Segregation-of-Duties **rule**: a **toxic pair** of catalog roles that must
 * not be held together (e.g. `create-supplier ⊗ approve-payment`). The pair is stored **normalised**
 * (`role_a_id <= role_b_id`) so `A⊗B` and `B⊗A` are the same rule — enforced by the unique index. A rule is
 * **retired** via `active = false` (never hard-deleted, so the history + rationale survive, T26).
 */
@Entity('sod_rule')
@Index('uq_sod_rule_pair', ['roleAId', 'roleBId'], { unique: true })
export class SodRule {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'role_a_id', type: 'uuid' })
  roleAId!: string;

  @Column({ name: 'role_b_id', type: 'uuid' })
  roleBId!: string;

  @Column({ type: 'varchar', length: 10 })
  severity!: SodSeverity;

  /** Why the pair is toxic — audit/evidence for the auditor. */
  @Column({ type: 'text' })
  rationale!: string;

  /** A retired rule (`false`) is kept for history but no longer enforced/scanned. */
  @Column({ type: 'boolean', default: true })
  active!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt!: Date;
}
