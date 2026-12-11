import { IsInt, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { PIM_ABSOLUTE_MAX_HOURS } from '../pim.service.js';

/** IGA-07/S032 — an eligible user activates a privileged role for a bounded window. */
export class ActivateDto {
  @IsUUID()
  roleId!: string;

  /** Mandatory reason (SEC-P4). */
  @IsString()
  @Length(1, 2000)
  reason!: string;

  /** Requested window (hours). The coarse DTO bound is the structural ceiling; the org operational cap
   *  (config.pim.maxActivationHours) and the per-role max are enforced server-side. */
  @IsInt()
  @Min(1)
  @Max(PIM_ABSOLUTE_MAX_HOURS)
  hours!: number;
}
