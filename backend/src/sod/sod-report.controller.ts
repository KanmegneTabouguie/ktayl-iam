import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { SodService } from './sod.service.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';

/**
 * IGA-05 / S048 (ADR-021) — SoD evidence for the auditor (admin/auditor-only). Surfaces the current posture:
 * standing violations + in-force exceptions. The bind/conflict/exception/violation EVENTS are append-only
 * audit rows already in the main audit export; this is the current-state snapshot (JSON, or `?format=csv`).
 */
@AdminOnly()
@Controller('sod')
export class SodReportController {
  constructor(private readonly sod: SodService) {}

  /** Standing SoD violations (users holding a toxic pair with no in-force exception). */
  @Get('violations')
  violations() {
    return this.sod.scanViolations();
  }

  /** Full SoD posture: violations + in-force exceptions. `?format=csv` for the violations as a spreadsheet. */
  @Get('report')
  async report(@Query('format') format: string | undefined, @Res() res: Response): Promise<void> {
    const report = await this.sod.report();
    if (format === 'csv') {
      const header = 'user,ruleId,severity,roleA,roleB';
      const body = report.violations
        .map((v) => `${v.userId},${v.rule.id},${v.rule.severity},${v.rule.roleAId},${v.rule.roleBId}`)
        .join('\n');
      res
        .status(200)
        .setHeader('Content-Type', 'text/csv')
        .setHeader('Content-Disposition', 'attachment; filename="sod-violations.csv"')
        .send(`${header}\n${body}\n`);
      return;
    }
    res.status(200).json(report);
  }
}
