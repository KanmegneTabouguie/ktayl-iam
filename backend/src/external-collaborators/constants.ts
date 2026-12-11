/**
 * Hard **structural** ceiling + default for an external-collaborator engagement length in days
 * (ADR-009 / IGA-07). `EXPIRY_CEILING_DAYS` is the compile-time bound the DTO `@Max()` decorator enforces
 * (a decorator argument cannot read runtime config). The org-tunable **operational** values are
 * `config.externalCollaborator.{expiryCeilingDays,expiryDefaultDays}` (env EXTERNAL_EXPIRY_*), clamped at
 * the service layer to these structural bounds — lower them for a stricter policy, never above the ceiling.
 */
export const EXPIRY_CEILING_DAYS = 180;
export const EXPIRY_DEFAULT_DAYS = 90;
