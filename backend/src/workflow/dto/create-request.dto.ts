import { IsOptional, IsString, IsUUID, Length, Matches } from 'class-validator';

/** A user requesting a role. The role is identified by its catalog **UUID (`roleId`) OR its code (`roleCode`)**. */
export class CreateRequestDto {
  /** The role's catalog UUID. Optional if `roleCode` is given. */
  @IsOptional()
  @IsUUID()
  roleId?: string;

  /** ADR-026 — the role's business code (e.g. `ktayl-fr-core-underwriter`). Optional if `roleId` is given. */
  @IsOptional()
  @IsString()
  @Length(3, 200)
  roleCode?: string;

  /**
   * The requester's matricule. Optional — defaults to the signed-in user. An admin may file a
   * request on behalf of another matricule (recorded as the requester; the actor is still audited).
   */
  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/, { message: 'requesterId must be a 6-digit matricule' })
  requesterId?: string;
}
