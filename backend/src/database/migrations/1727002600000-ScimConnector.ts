import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * IGA-04 / S055 (ADR-023) — outbound SCIM connector foundation: the per-app connector fields
 * (`application.scim_enabled` + `scim_base_url`) + the `scim_link` connector-state table (external id +
 * status + fail-safe error trail), unique on (application, user), indexed on status for the reconcile.
 * Additive + inert on an empty catalog; the bearer token is config/secret, not a column (T33).
 */
export class ScimConnector1727002600000 implements MigrationInterface {
  name = 'ScimConnector1727002600000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE "application" ADD COLUMN IF NOT EXISTS "scim_enabled" boolean NOT NULL DEFAULT false`,
    );
    await q.query(`ALTER TABLE "application" ADD COLUMN IF NOT EXISTS "scim_base_url" varchar(300)`);
    await q.query(`
      CREATE TABLE IF NOT EXISTS "scim_link" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "application_id" uuid NOT NULL,
        "user_id" varchar(32) NOT NULL,
        "external_id" varchar(200),
        "status" varchar(20) NOT NULL DEFAULT 'active',
        "last_synced_at" timestamptz,
        "last_error" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_scim_link_application" FOREIGN KEY ("application_id")
          REFERENCES "application" ("id") ON DELETE CASCADE,
        CONSTRAINT "uq_scim_link_app_user" UNIQUE ("application_id", "user_id")
      )
    `);
    await q.query(`CREATE INDEX IF NOT EXISTS "idx_scim_link_status" ON "scim_link" ("status")`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS "idx_scim_link_status"`);
    await q.query(`DROP TABLE IF EXISTS "scim_link"`);
    await q.query(`ALTER TABLE "application" DROP COLUMN IF EXISTS "scim_base_url"`);
    await q.query(`ALTER TABLE "application" DROP COLUMN IF EXISTS "scim_enabled"`);
  }
}
