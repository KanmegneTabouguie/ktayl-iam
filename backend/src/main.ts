import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe } from '@nestjs/common';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import pg from 'pg';
import passport from 'passport';
import helmet from 'helmet';
import { SwaggerModule } from '@nestjs/swagger';
import type { AppConfig } from './config/configuration.js';
import { AppModule } from './app.module.js';
import { buildOpenApiDocument } from './openapi.js';
import { AllExceptionsFilter } from './common/http-exception.filter.js';
import { helmetOptions } from './common/security-headers.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Behind ingress-nginx (TLS terminated there, HTTP to the pod). Trust the proxy's
  // X-Forwarded-Proto so req.secure=true → express-session actually SETS the `secure`
  // session cookie. Without this the cookie is dropped → OIDC `state` isn't stored →
  // passport fails on callback → 401 before validate() ever runs.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  app.setGlobalPrefix('api');
  // Strip unknown props, reject extras, and coerce DTO types across all endpoints.
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  // Standardise every error body to { error: { code, message, details } }.
  app.useGlobalFilters(new AllExceptionsFilter());
  app.use(helmet(helmetOptions));

  // OpenAPI (SA artefact #8): Swagger UI at /api/docs + the spec JSON at /api/docs-json. Served as
  // middleware by SwaggerModule (outside the global guard pipeline) so the schema is browsable.
  SwaggerModule.setup('api/docs', app, buildOpenApiDocument(app), {
    jsonDocumentUrl: 'api/docs-json',
  });

  app.enableCors({
    origin: config.get<string>('frontendUrl'),
    credentials: true,
  });

  // 12-factor #6 — sessions live in Postgres (the IAM app's own DB, an attached backing service),
  // NOT the default in-memory MemoryStore. That lets the console run >1 replica and survive a pod
  // restart without logging everyone out. The `session` table is migration-owned (SessionStore
  // migration), so createTableIfMissing stays false — the app never does runtime DDL.
  const db = config.get<AppConfig['database']>('database')!;
  const PgSession = connectPgSimple(session);
  const sessionPool = new pg.Pool({
    host: db.host,
    port: db.port,
    user: db.user,
    password: db.password,
    database: db.name,
  });
  app.use(
    session({
      store: new PgSession({ pool: sessionPool, tableName: 'session', createTableIfMissing: false }),
      secret: config.get<string>('sessionSecret')!,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: config.get<string>('nodeEnv') === 'production',
        sameSite: 'lax',
        maxAge: config.get<number>('sessionMaxAgeHours')! * 60 * 60 * 1000, // SESSION_MAX_AGE_HOURS (default 8h)
      },
    }),
  );
  app.use(passport.initialize());
  app.use(passport.session());

  await app.listen(config.get<number>('port') ?? 3000);
}
await bootstrap();
