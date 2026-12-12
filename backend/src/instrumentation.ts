import { buildSdk } from './otel.js';

/**
 * OTEL entry point — loaded via `node --import ./dist/instrumentation.js` BEFORE the app, so the
 * auto-instrumentations hook the http/pg/nest modules at require/import time. No-op (no collector) → the
 * app starts normally with tracing off.
 */
const sdk = buildSdk();
if (sdk) {
  sdk.start();
  // eslint-disable-next-line no-console
  console.log(`[otel] tracing enabled → ${process.env.OTEL_EXPORTER_OTLP_ENDPOINT}`);
  const shutdown = (): void => {
    void sdk.shutdown().finally(() => process.exit(0));
  };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
} else {
  // eslint-disable-next-line no-console
  console.log('[otel] OTEL_EXPORTER_OTLP_ENDPOINT blank → tracing disabled (no-op)');
}
