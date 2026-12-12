import type { HelmetOptions } from 'helmet';

/**
 * Output-security response headers (shared by main.ts and the integration harness so tests see the real
 * surface). Hardens the API per the OWASP API-security output checklist:
 *   • `X-Content-Type-Options: nosniff`        — helmet default (stops MIME sniffing).
 *   • `X-Frame-Options: DENY` + `frame-ancestors 'none'` — clickjacking: the API/Swagger is never framed.
 *   • `Content-Security-Policy: default-src 'none'` — deny-by-default. API responses are JSON (CSP is moot
 *     for them); the few extra directives exist ONLY so the Swagger UI at /api/docs renders.
 *   • `Strict-Transport-Security`               — helmet default (anti SSL-strip).
 *   • `X-Powered-By` removed                    — helmet default (no framework fingerprinting).
 */
export const helmetOptions: HelmetOptions = {
  frameguard: { action: 'deny' },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'none'"],
      // Swagger UI (@nestjs/swagger) assets — harmless on JSON responses, required for /api/docs.
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
    },
  },
};
