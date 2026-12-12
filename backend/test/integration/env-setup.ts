/**
 * L2 setupFile — runs BEFORE any test module (and therefore before AppModule) is imported, so the
 * REQUIRED env is present when the config is validated. CI has no `.env` file (only local dev does),
 * so these must be provided here. DATABASE_* are placeholders; the real testcontainer values override
 * them in the harness before the app boots. `??=` so a real env (e.g. local .env) still wins.
 */
const REQUIRED_TEST_ENV: Record<string, string> = {
  SESSION_SECRET: 'integration-test-session-secret',
  AUTHENTIK_ISSUER: 'http://localhost:9100/application/o/ktayl-iam/',
  AUTHENTIK_AUTH_URL: 'http://localhost:9100/application/o/authorize/',
  AUTHENTIK_TOKEN_URL: 'http://localhost:9100/application/o/token/',
  AUTHENTIK_USERINFO_URL: 'http://localhost:9100/application/o/userinfo/',
  AUTHENTIK_CLIENT_ID: 'integration-test',
  AUTHENTIK_CLIENT_SECRET: 'integration-test',
  AUTHENTIK_CALLBACK_URL: 'http://localhost:3000/api/auth/callback',
  FALLBACK_APPROVER: '900001',
  WORKLOAD_TOKEN_SIGNING_KEY: 'integration-test-workload-signing-key-32char', // >=32 chars (SEC-WL4); enables /oauth/token + guard
  NODE_ENV: 'test',
  DATABASE_HOST: 'placeholder',
  DATABASE_PORT: '5432',
  DATABASE_USER: 'placeholder',
  DATABASE_PASSWORD: 'placeholder',
  DATABASE_NAME: 'placeholder',
};
for (const [k, v] of Object.entries(REQUIRED_TEST_ENV)) process.env[k] ??= v;
