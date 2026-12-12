import { describe, it, expect } from 'vitest';
import { NodeSDK } from '@opentelemetry/sdk-node';
import { buildSdk } from './otel.js';

describe('buildSdk (OTEL)', () => {
  it('returns null (no-op) when OTEL_EXPORTER_OTLP_ENDPOINT is blank or absent', () => {
    expect(buildSdk({})).toBeNull();
    expect(buildSdk({ OTEL_EXPORTER_OTLP_ENDPOINT: '' })).toBeNull();
    expect(buildSdk({ OTEL_EXPORTER_OTLP_ENDPOINT: '   ' })).toBeNull();
  });

  it('builds a NodeSDK when a collector endpoint is configured', () => {
    const sdk = buildSdk({ OTEL_EXPORTER_OTLP_ENDPOINT: 'http://otel-collector:4318' });
    expect(sdk).toBeInstanceOf(NodeSDK);
  });
});
