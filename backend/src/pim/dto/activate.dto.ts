import { IsInt, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { MAX_ACTIVATION_HOURS } from '../pim.service.js';

/** IGA-07/S032 — an eligible user activates a privileged role for a bounded window. */
export class ActivateDto {
  @IsUUID()
  roleId!: string;

  /** Mandatory reason (SEC-P4). */
  @IsString()
  @Length(1, 2000)
  reason!: string;

  /** Requested window (hours). The coarse DTO bound is the global cap; the per-role max is enforced server-side. */
  @IsInt()
  @Min(1)
  @Max(MAX_ACTIVATION_HOURS)
  hours!: number;
}
