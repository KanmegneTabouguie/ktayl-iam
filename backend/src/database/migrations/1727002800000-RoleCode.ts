import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ADR-026 — role business code + scope (multi-country nomenclature). Adds `role.code` (unique, the
 * standardized `ktayl-<scope>-<app>-<role>`) + `role.scope` (default `global`). Backfills existing rows to a
 * standard-compliant `global` code derived from the app ref + role name (the Authentik group ref is left
 * untouched — enforcement is unchanged). Additive + inert on an empty catalog.
 */
export class RoleCode1727002800000 implements MigrationInterface {
  name = 'RoleCode1727002800000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "role" ADD COLUMN IF NOT EXISTS "code" varchar(200)`);
    await q.query(`ALTER TABLE "role" ADD COLUMN IF NOT EXISTS "scope" varchar(40) NOT NULL DEFAULT 'global'`);
    // Backfill: ktayl-global-<app_ref>-<role_name>, lowercased, non-alphanum → '-'. Unique because
    // (authentik_app_ref, name) is unique globally. Skip rows whose app has no ref (code stays null).
    await q.query(`
      UPDATE "role" r
      SET "code" = 'ktayl-global-'
        || regexp_replace(lower(a."authentik_app_ref"), '[^a-z0-9]+', '-', 'g') || '-'
        || regexp_replace(lower(r."name"), '[^a-z0-9]+', '-', 'g')
      FROM "application" a
      WHERE r."application_id" = a."id" AND r."code" IS NULL
        AND a."authentik_app_ref" IS NOT NULL AND a."authentik_app_ref" <> ''
    `);
    await q.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "uq_role_code" ON "role" ("code") WHERE "code" IS NOT NULL`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS "uq_role_code"`);
    await q.query(`ALTER TABLE "role" DROP COLUMN IF EXISTS "scope"`);
    await q.query(`ALTER TABLE "role" DROP COLUMN IF EXISTS "code"`);
  }
}
