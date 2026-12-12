import { IsBoolean, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';

/** IGA-04 / S060 — admin update of an app's SCIM connector (enable + base URL). Token stays config/secret. */
export class UpdateScimConnectorDto {
  @IsBoolean()
  enabled!: boolean;

  /** The app's SCIM 2.0 base URL; null/empty clears it. Required when enabling. */
  @IsOptional()
  @ValidateIf((o: UpdateScimConnectorDto) => o.baseUrl !== null)
  @IsString()
  @MaxLength(300)
  baseUrl?: string | null;
}
