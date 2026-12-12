import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * IGA-09 / S061 (ADR-020) — workload authorization policy on the service account: the least-privilege
 * `scopes` set + a declared `purpose` + the workload client-credentials (`workload_client_id` unique +
 * scrypt-hashed `workload_client_secret_hash`, never the value). Additive + inert on an empty table;
 * empty scopes = deny everything (least-privilege default).
 */
export class WorkloadAuthz1727002700000 implements MigrationInterface {
  name = 'WorkloadAuthz1727002700000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE "service_account" ADD COLUMN IF NOT EXISTS "scopes" text[] NOT NULL DEFAULT '{}'`,
    );
    await q.query(`ALTER TABLE "service_account" ADD COLUMN IF NOT EXISTS "purpose" text`);
    await q.query(
      `ALTER TABLE "service_account" ADD COLUMN IF NOT EXISTS "workload_client_id" varchar(160)`,
    );
    await q.query(
      `ALTER TABLE "service_account" ADD COLUMN IF NOT EXISTS "workload_client_secret_hash" varchar(400)`,
    );
    await q.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "uq_service_account_workload_client_id" ` +
        `ON "service_account" ("workload_client_id") WHERE "workload_client_id" IS NOT NULL`,
    );
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX IF EXISTS "uq_service_account_workload_client_id"`);
    await q.query(`ALTER TABLE "service_account" DROP COLUMN IF EXISTS "workload_client_secret_hash"`);
    await q.query(`ALTER TABLE "service_account" DROP COLUMN IF EXISTS "workload_client_id"`);
    await q.query(`ALTER TABLE "service_account" DROP COLUMN IF EXISTS "purpose"`);
    await q.query(`ALTER TABLE "service_account" DROP COLUMN IF EXISTS "scopes"`);
  }
}
