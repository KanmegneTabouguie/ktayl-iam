import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Test } from '@nestjs/testing';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import helmet from 'helmet';
import { AppModule } from '../../src/app.module.js';
import { AllExceptionsFilter } from '../../src/common/http-exception.filter.js';
import { helmetOptions } from '../../src/common/security-headers.js';

/**
 * L2 integration harness — boots the REAL NestJS app against an ephemeral PostgreSQL (testcontainers).
 * The actual TypeORM migrations run on init, so the tests exercise the real schema (FKs, text[], jsonb,
 * the append-only audit RULES, indexes) + the business services against real SQL. Authentik/ERPNext/mail
 * clients are left unconfigured (blank tokens) → they no-op gracefully, keeping the test DB-focused.
 *
 * The non-DB REQUIRED env is set by the `env-setup.ts` setupFile (before any import); here we only point
 * DATABASE_* at the freshly-started container, then boot.
 */
export interface IntegrationApp {
  app: INestApplication;
  ds: DataSource;
  container: StartedPostgreSqlContainer;
}

/**
 * `fakeAuth` (L4 only) injects an authenticated principal from the `x-test-user` header via Express
 * middleware (BEFORE the guards), so supertest can drive a HUMAN journey across admin/approver endpoints
 * acting as different matricules — the REAL guards still run (they just see a session), and the four-eyes
 * business rule stays genuine (two distinct approvers). L2/L3 omit it and get the real 401/403 contract.
 */
export interface StartOptions {
  fakeAuth?: boolean;
}

export async function startIntegrationApp(opts: StartOptions = {}): Promise<IntegrationApp> {
  const container = await new PostgreSqlContainer('postgres:16-alpine').start();
  process.env.DATABASE_HOST = container.getHost();
  process.env.DATABASE_PORT = String(container.getPort());
  process.env.DATABASE_USER = container.getUsername();
  process.env.DATABASE_PASSWORD = container.getPassword();
  process.env.DATABASE_NAME = container.getDatabase();

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  if (opts.fakeAuth) {
    // Inject a session-like principal from a header (runs before the Nest guards, which then pass).
    app.use((req: any, _res: any, next: () => void) => {
      const username = (req.headers['x-test-user'] as string) || '900001';
      req.user = { username, isAdmin: true };
      req.isAuthenticated = () => true;
      next();
    });
  }
  // Mirror the prod bootstrap (main.ts) so L3 HTTP contract tests see the real surface: the `/api`
  // prefix + the global ValidationPipe (400 on unknown/invalid body). Session/passport are omitted
  // (the contract suites hit @Public / workload-token endpoints, not session-guarded ones).
  app.setGlobalPrefix('api');
  app.use(helmet(helmetOptions)); // same output-security headers as prod (main.ts)
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter()); // same standardized error body as prod (main.ts)
  await app.init(); // runs the migrations (migrationsRun: true)
  const ds = app.get(DataSource);
  return { app, ds, container };
}

export async function stopIntegrationApp(it: IntegrationApp | undefined): Promise<void> {
  if (!it) return;
  await it.app.close();
  await it.container.stop();
}
