import { IsString, IsUUID, Length } from 'class-validator';

/** IGA-05/S046 — a user requests a governed exception to a SoD rule that blocks their access (for themselves). */
export class RequestSodExceptionDto {
  @IsUUID()
  ruleId!: string;

  /** Mandatory justification (the risk acceptance, audit/evidence). */
  @IsString()
  @Length(1, 2000)
  justification!: string;
}
