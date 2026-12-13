import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { MetricsService } from './metrics.service.js';

/**
 * OBS-1 — times every HTTP request and feeds the two Prometheus series. The `handler` label is the stable
 * `Controller.method` name (NOT the URL), so no request-path id ever lands in a metric label.
 */
@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const start = process.hrtime.bigint();
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const handler = `${context.getClass().name}.${context.getHandler().name}`;
    const record = (): void => {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      this.metrics.observe(req.method, handler, res.statusCode, seconds);
    };
    return next.handle().pipe(tap({ next: record, error: record }));
  }
}
