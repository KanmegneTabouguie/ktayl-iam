/**
 * Response DTOs for the workload plane — declared so the OpenAPI contract carries real response schemas
 * (not an empty object), which the L3 contract tests validate the live responses against. Plain classes;
 * the @nestjs/swagger CLI plugin infers the property schemas.
 */

/** The OAuth2 client-credentials token response (`POST /oauth/token`). */
export class TokenResponseDto {
  access_token!: string;
  token_type!: 'Bearer';
  /** Lifetime in seconds. */
  expires_in!: number;
  /** Space-separated granted scopes. */
  scope!: string;
}

/** One contract row returned by the demo protected resource. */
export class ContractRowDto {
  id!: string;
  title!: string;
}

/** The policy-protected demo resource response (`GET /workload/contracts`). */
export class WorkloadContractsResponseDto {
  resource!: string;
  /** The scopes carried by the presented token. */
  scopedTo!: string[];
  contracts!: ContractRowDto[];
}

/** The minted workload credential (`POST /service-accounts/:id/workload-credential`) — secret shown once. */
export class WorkloadCredentialDto {
  clientId!: string;
  clientSecret!: string;
}
