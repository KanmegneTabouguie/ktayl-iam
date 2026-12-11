import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';
import { PIM_ABSOLUTE_MAX_HOURS } from '../pim.service.js';

/** IGA-07/S031 — flag a role privileged/JIT with its activation policy. */
export class MarkPrivilegedDto {
  @IsInt()
  @Min(1)
  // Structural ceiling; the org operational cap (config.pim.maxActivationHours) is enforced server-side.
  @Max(PIM_ABSOLUTE_MAX_HOURS)
  maxHours!: number;

  @IsOptional()
  @IsBoolean()
  requiresApproval?: boolean;

  @IsOptional()
  @IsBoolean()
  requiresMfa?: boolean;
}
