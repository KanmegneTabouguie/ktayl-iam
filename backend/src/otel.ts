import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';

/**
 * OpenTelemetry distributed tracing (observability). PURE BUILDER — no side effects, so it is unit-testable;
 * `instrumentation.ts` is the entry that actually starts it (loaded via `node --import`).
 *
 * **Fail-closed / no-op when `OTEL_EXPORTER_OTLP_ENDPOINT` is blank** (same discipline as the NATS consumer):
 * no collector configured → tracing is simply off, the app runs identically. When set, auto-instruments
 * HTTP, Express/Nest, `pg`/TypeORM and outbound `fetch`/http (→ Authentik / ERPNext / NATS) and exports OTLP
 * spans to the platform collector (Tempo).
 */
export function buildSdk(env: NodeJS.ProcessEnv = process.env): NodeSDK | null {
  const endpoint = env.OTEL_EXPORTER_OTLP_ENDPOINT?.trim();
  if (!endpoint) return null;
  return new NodeSDK({
    serviceName: env.OTEL_SERVICE_NAME?.trim() || 'ktayl-iam',
    traceExporter: new OTLPTraceExporter({ url: `${endpoint.replace(/\/$/, '')}/v1/traces` }),
    instrumentations: [
      getNodeAutoInstrumentations({
        '@opentelemetry/instrumentation-fs': { enabled: false }, // too noisy, low value
      }),
    ],
  });
}
