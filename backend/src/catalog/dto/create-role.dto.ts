import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';

export class CreateRoleDto {
  @IsString()
  @Length(2, 120)
  name!: string;

  /** ADR-026 — scope for the role code: `global` (default) or an ISO-3166 country / BU code (2–8 lowercase). */
  @IsOptional()
  @IsString()
  @Matches(/^(global|[a-z0-9]{2,8})$/, { message: 'scope must be "global" or a 2–8 char lowercase country/BU code' })
  scope?: string;

  /** ADR-029 — access level on the app: `read` (consult only) or `write` (mutating). Default: derived from the name. */
  @IsOptional()
  @IsIn(['read', 'write'], { message: 'accessLevel must be "read" or "write"' })
  accessLevel?: 'read' | 'write';

  /** AC-4: a role must have an owner (approver #2) — required, non-empty. */
  @IsString()
  @Length(1, 32)
  owner!: string;

  @IsString()
  @Length(1, 160)
  authentikGroupRef!: string;

  @IsOptional()
  @IsString()
  @Length(0, 2000)
  description?: string;
}
