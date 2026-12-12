import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module.js';

/**
 * L2 integration harness — boots the REAL NestJS app against an ephemeral PostgreSQL (testcontainers).
 * The actual TypeORM migrations run on init, so the tests exercise the real schema (FKs, text[], jsonb,
 * the append-only audit RULES, indexes) + the business services against real SQL. Authentik/ERPNext/mail
 * clients are left unconfigured (blank tokens) → they no-op gracefully, keeping the test DB-focused.
 */
export interface IntegrationApp {
  app: INestApplication;
  ds: DataSource;
  container: StartedPostgreSqlContainer;
}

/** Dummy values for the env the app REQUIRES at boot (none point at a real service). */
const DUMMY_ENV: Record<string, string> = {
  SESSION_SECRET: 'integration-test-session-secret',
  AUTHENTIK_ISSUER: 'http://localhost:9100/application/o/ktayl-iam/',
  AUTHENTIK_AUTH_URL: 'http://localhost:9100/application/o/authorize/',
  AUTHENTIK_TOKEN_URL: 'http://localhost:9100/application/o/token/',
  AUTHENTIK_USERINFO_URL: 'http://localhost:9100/application/o/userinfo/',
  AUTHENTIK_CLIENT_ID: 'integration-test',
  AUTHENTIK_CLIENT_SECRET: 'integration-test',
  AUTHENTIK_CALLBACK_URL: 'http://localhost:3000/api/auth/callback',
  FALLBACK_APPROVER: '900001',
  NODE_ENV: 'test',
};

export async function startIntegrationApp(): Promise<IntegrationApp> {
  const container = await new PostgreSqlContainer('postgres:16-alpine').start();
  Object.assign(process.env, DUMMY_ENV, {
    DATABASE_HOST: container.getHost(),
    DATABASE_PORT: String(container.getPort()),
    DATABASE_USER: container.getUsername(),
    DATABASE_PASSWORD: container.getPassword(),
    DATABASE_NAME: container.getDatabase(),
  });
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  await app.init(); // runs the migrations (migrationsRun: true)
  const ds = app.get(DataSource);
  return { app, ds, container };
}

export async function stopIntegrationApp(it: IntegrationApp | undefined): Promise<void> {
  if (!it) return;
  await it.app.close();
  await it.container.stop();
}
