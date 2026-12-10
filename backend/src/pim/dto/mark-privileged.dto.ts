import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';
import { MAX_ACTIVATION_HOURS } from '../pim.service.js';

/** IGA-07/S031 — flag a role privileged/JIT with its activation policy. */
export class MarkPrivilegedDto {
  @IsInt()
  @Min(1)
  @Max(MAX_ACTIVATION_HOURS)
  maxHours!: number;

  @IsOptional()
  @IsBoolean()
  requiresApproval?: boolean;

  @IsOptional()
  @IsBoolean()
  requiresMfa?: boolean;
}
