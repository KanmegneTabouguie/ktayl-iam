import { Controller, Get, Header, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { MetricsService } from './metrics.service.js';
import { Public } from '../auth/public.decorator.js';

/**
 * OBS-1 — Prometheus scrape endpoint `GET /api/metrics`. `@Public` (no human session — Prometheus scrapes
 * machine-to-machine); reachability is bounded by the ingress NetworkPolicy (the monitoring ns must be in
 * the allowlist). Excluded from the OpenAPI contract (ops surface, not a product API).
 */
@Controller('metrics')
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @Public()
  @ApiExcludeEndpoint()
  @Get()
  @Header('Cache-Control', 'no-store')
  async scrape(@Res() res: Response): Promise<void> {
    res.setHeader('Content-Type', this.metrics.contentType);
    res.send(await this.metrics.metrics());
  }
}
