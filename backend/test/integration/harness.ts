import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Test } from '@nestjs/testing';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module.js';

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

export async function startIntegrationApp(): Promise<IntegrationApp> {
  const container = await new PostgreSqlContainer('postgres:16-alpine').start();
  process.env.DATABASE_HOST = container.getHost();
  process.env.DATABASE_PORT = String(container.getPort());
  process.env.DATABASE_USER = container.getUsername();
  process.env.DATABASE_PASSWORD = container.getPassword();
  process.env.DATABASE_NAME = container.getDatabase();

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  // Mirror the prod bootstrap (main.ts) so L3 HTTP contract tests see the real surface: the `/api`
  // prefix + the global ValidationPipe (400 on unknown/invalid body). Session/passport are omitted
  // (the contract suites hit @Public / workload-token endpoints, not session-guarded ones).
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init(); // runs the migrations (migrationsRun: true)
  const ds = app.get(DataSource);
  return { app, ds, container };
}

export async function stopIntegrationApp(it: IntegrationApp | undefined): Promise<void> {
  if (!it) return;
  await it.app.close();
  await it.container.stop();
}
