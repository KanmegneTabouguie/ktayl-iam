import { IsString, Length } from 'class-validator';

/** IGA-07/S031 — grant a user eligibility for a privileged role (the matricule). */
export class GrantEligibilityDto {
  @IsString()
  @Length(1, 32)
  userId!: string;
}
