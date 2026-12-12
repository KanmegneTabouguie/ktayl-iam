import { SetMetadata } from '@nestjs/common';

/** IGA-09 / S063 (ADR-020) — the scope a workload token must carry to call a protected endpoint. */
export const REQUIRE_SCOPE_KEY = 'require_scope';

/** Declare the required workload scope on a handler, e.g. `@RequireScope('contracts:read')`. */
export const RequireScope = (scope: string) => SetMetadata(REQUIRE_SCOPE_KEY, scope);
