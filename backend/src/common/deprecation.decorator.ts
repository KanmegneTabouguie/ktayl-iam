import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';

/** ADR-027 — metadata key read by the DeprecationInterceptor to emit RFC 8594 headers. */
export const DEPRECATION_KEY = 'api_deprecation';

/** ADR-027 — the deprecation contract for one endpoint (committed constants, never computed at runtime). */
export interface DeprecationMeta {
  /** ISO date the endpoint became deprecated (emitted as the `Deprecation` header). */
  since: string;
  /** ISO date the endpoint may stop responding (emitted as the RFC 8594 `Sunset` header). */
  sunset: string;
  /** Path/URL of the replacement (emitted as `Link; rel="successor-version"`). */
  successor?: string;
  /** Link to the deprecation policy (emitted as `Link; rel="deprecation"`). */
  policy?: string;
}

/**
 * ADR-027 — mark an endpoint deprecated: flags it `deprecated` in the OpenAPI contract (so Swagger UI
 * strikes it through and the drift-check records it) AND tags it so the DeprecationInterceptor adds the
 * RFC 8594 `Deprecation` / `Sunset` / `Link` response headers. The endpoint keeps working until its sunset.
 */
export function Deprecated(meta: DeprecationMeta) {
  return applyDecorators(SetMetadata(DEPRECATION_KEY, meta), ApiOperation({ deprecated: true }));
}
