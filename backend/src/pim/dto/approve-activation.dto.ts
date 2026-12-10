import { IsBoolean, IsOptional, IsString, Length } from 'class-validator';

/** IGA-07/S033 — a designated approver decides a pending activation. */
export class ApproveActivationDto {
  @IsBoolean()
  approved!: boolean;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  comment?: string;
}
