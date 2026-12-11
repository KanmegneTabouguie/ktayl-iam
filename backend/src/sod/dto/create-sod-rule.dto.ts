import { IsIn, IsString, IsUUID, Length } from 'class-validator';
import { SOD_SEVERITIES, type SodSeverity } from '../entities/sod-rule.entity.js';

/** IGA-05/S044 — define a toxic role pair (order-independent: A⊗B == B⊗A). */
export class CreateSodRuleDto {
  @IsUUID()
  roleAId!: string;

  @IsUUID()
  roleBId!: string;

  @IsIn(SOD_SEVERITIES, { message: `severity must be one of: ${SOD_SEVERITIES.join(', ')}` })
  severity!: SodSeverity;

  @IsString()
  @Length(1, 2000)
  rationale!: string;
}
