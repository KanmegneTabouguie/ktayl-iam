import { Injectable } from '@nestjs/common';
import { Counter, Histogram, Registry, collectDefaultMetrics } from 'prom-client';

/**
 * OBS-1 — application Prometheus metrics. Owns a dedicated Registry (default Node/process metrics +
 * two HTTP series). Labels are LOW-cardinality on purpose — `handler` is `Controller.method`, never the
 * raw URL, so request-path IDs (matricule / UUID) never explode the cardinality or leak into metrics.
 */
@Injectable()
export class MetricsService {
  readonly registry = new Registry();
  readonly httpDuration: Histogram<'method' | 'handler' | 'status'>;
  readonly httpTotal: Counter<'method' | 'handler' | 'status'>;

  constructor() {
    collectDefaultMetrics({ register: this.registry });
    this.httpDuration = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'handler', 'status'],
      buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
      registers: [this.registry],
    });
    this.httpTotal = new Counter({
      name: 'http_requests_total',
      help: 'Total HTTP requests',
      labelNames: ['method', 'handler', 'status'],
      registers: [this.registry],
    });
  }

  /** Record one finished request. */
  observe(method: string, handler: string, status: number, seconds: number): void {
    const labels = { method, handler, status: String(status) };
    this.httpDuration.observe(labels, seconds);
    this.httpTotal.inc(labels);
  }

  metrics(): Promise<string> {
    return this.registry.metrics();
  }

  get contentType(): string {
    return this.registry.contentType;
  }
}
