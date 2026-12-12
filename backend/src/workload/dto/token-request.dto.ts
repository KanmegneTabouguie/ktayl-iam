import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

/** IGA-09 / S062 — the OAuth2 client-credentials grant body (JSON). */
export class TokenRequestDto {
  @IsIn(['client_credentials'])
  grant_type!: 'client_credentials';

  @IsString()
  @MaxLength(200)
  client_id!: string;

  @IsString()
  @MaxLength(400)
  client_secret!: string;

  /** Optional space-separated subset of the granted scopes (least-privilege down-scoping). */
  @IsOptional()
  @IsString()
  @MaxLength(400)
  scope?: string;
}
