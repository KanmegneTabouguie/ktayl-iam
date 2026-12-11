import { IsBoolean } from 'class-validator';

/** IGA-05/S044 — retire (`false`) or reactivate (`true`) a SoD rule. */
export class SetSodRuleActiveDto {
  @IsBoolean()
  active!: boolean;
}
