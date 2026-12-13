import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ADR-029 — role access level (read/write). Adds `role.access_level` (default `read` = least privilege),
 * backfills it from the role name (read-ish names → read, else write), and appends the access suffix
 * (`-r`/`-w`) to the already-backfilled `code` (ADR-026) so the business code encodes read/write
 * (`ktayl-<scope>-<app>-<role>-<r|w>`). Authentik group ref untouched (enforcement unchanged). Idempotent.
 */
export class RoleAccessLevel1727003000000 implements MigrationInterface {
  name = 'RoleAccessLevel1727003000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(
      `ALTER TABLE "role" ADD COLUMN IF NOT EXISTS "access_level" varchar(10) NOT NULL DEFAULT 'read'`,
    );
    // Backfill: anything whose name does NOT look read-only becomes write (matches deriveAccessLevel).
    await q.query(`
      UPDATE "role"
      SET "access_level" = 'write'
      WHERE lower("name") !~ '(read|readonly|view|viewer|lecteur|lecture|consult|audit|analyst|observ)'
    `);
    // Append the access suffix to the business code (skip rows that already carry a -r/-w suffix).
    await q.query(`
      UPDATE "role"
      SET "code" = "code" || '-' || CASE WHEN "access_level" = 'read' THEN 'r' ELSE 'w' END
      WHERE "code" IS NOT NULL AND "code" NOT LIKE '%-r' AND "code" NOT LIKE '%-w'
    `);
  }

  async down(q: QueryRunner): Promise<void> {
    // Strip the suffix back off the code, then drop the column.
    await q.query(`UPDATE "role" SET "code" = left("code", length("code") - 2)
      WHERE "code" LIKE '%-r' OR "code" LIKE '%-w'`);
    await q.query(`ALTER TABLE "role" DROP COLUMN IF EXISTS "access_level"`);
  }
}
