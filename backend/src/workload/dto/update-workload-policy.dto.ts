import { ArrayMaxSize, IsArray, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

/** A scope is `resource:action` (lowercase/digits/_/-, action may be `*`). */
const SCOPE_RE = /^[a-z0-9_-]+:[a-z0-9_*-]+$/;

/** IGA-09 / S064 — admin update of a workload identity's least-privilege authorization policy. */
export class UpdateWorkloadPolicyDto {
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Matches(SCOPE_RE, { each: true, message: 'each scope must be resource:action (e.g. contracts:read)' })
  scopes!: string[];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  purpose?: string | null;
}
