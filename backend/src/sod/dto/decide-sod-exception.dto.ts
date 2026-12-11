import { IsBoolean, IsOptional, IsString, Length } from 'class-validator';

/** IGA-05/S046 — a designated approver decides a pending SoD exception (four-eyes, not the user). */
export class DecideSodExceptionDto {
  @IsBoolean()
  approved!: boolean;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  comment?: string;
}
