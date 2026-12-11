import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SodRule, type SodSeverity } from './entities/sod-rule.entity.js';
import { Role } from '../catalog/entities/role.entity.js';
import { AuditService } from '../catalog/audit.service.js';

export interface CreateSodRuleInput {
  roleAId: string;
  roleBId: string;
  severity: SodSeverity;
  rationale: string;
}

/**
 * IGA-05 / S044 (ADR-021) — the Segregation-of-Duties **rule catalog** (toxic role pairs). Owns the rule
 * CRUD: create a normalised pair (order-independent, both roles must exist, no self-pair, no duplicate),
 * list, and **retire/reactivate** via `active` (never hard-delete, T26). The grant-time check (S045), the
 * exception workflow (S046) and the standing scan (S047) consume these rules.
 */
@Injectable()
export class SodService {
  constructor(
    @InjectRepository(SodRule)
    private readonly rules: Repository<SodRule>,
    @InjectRepository(Role)
    private readonly roles: Repository<Role>,
    private readonly audit: AuditService,
  ) {}

  /** Normalise a pair so A⊗B and B⊗A map to the same stored rule (`a <= b` by uuid string). */
  private normalise(x: string, y: string): { a: string; b: string } {
    return x <= y ? { a: x, b: y } : { a: y, b: x };
  }

  /** Define a toxic role pair. Rejects a self-pair (400), an unknown role (404) and a duplicate pair (409). */
  async create(input: CreateSodRuleInput, actor: string): Promise<SodRule> {
    if (input.roleAId === input.roleBId) {
      throw new BadRequestException('a SoD rule must pair two DIFFERENT roles');
    }
    const { a, b } = this.normalise(input.roleAId, input.roleBId);
    const found = await this.roles.find({ where: [{ id: a }, { id: b }] });
    if (found.length < 2) throw new NotFoundException('one or both roles do not exist');
    if (await this.rules.exists({ where: { roleAId: a, roleBId: b } })) {
      throw new ConflictException('a SoD rule already exists for this role pair (retire/reactivate it instead)');
    }
    const rule = await this.rules.save(
      this.rules.create({ roleAId: a, roleBId: b, severity: input.severity, rationale: input.rationale, active: true }),
    );
    await this.audit.record({ actor, action: 'sod_rule.created', entityType: 'sod_rule', entityId: rule.id, detail: {
      roleAId: a,
      roleBId: b,
      severity: input.severity,
    } });
    return rule;
  }

  /** All rules (most recent first); optionally only the active ones. */
  list(activeOnly = false): Promise<SodRule[]> {
    return this.rules.find({ where: activeOnly ? { active: true } : {}, order: { createdAt: 'DESC' } });
  }

  /** Retire (`active=false`) or reactivate (`active=true`) a rule — never a hard delete (history kept). */
  async setActive(id: string, active: boolean, actor: string): Promise<SodRule> {
    const rule = await this.rules.findOne({ where: { id } });
    if (!rule) throw new NotFoundException(`SoD rule ${id} not found`);
    if (rule.active !== active) {
      rule.active = active;
      await this.rules.save(rule);
      await this.audit.record({
        actor,
        action: active ? 'sod_rule.reactivated' : 'sod_rule.retired',
        entityType: 'sod_rule',
        entityId: rule.id,
        detail: { roleAId: rule.roleAId, roleBId: rule.roleBId },
      });
    }
    return rule;
  }
}
