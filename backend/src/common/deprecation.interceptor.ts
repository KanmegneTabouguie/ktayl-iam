import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import type { Observable } from 'rxjs';
import { DEPRECATION_KEY, type DeprecationMeta } from './deprecation.decorator.js';

/**
 * ADR-027 — emits the RFC 8594 deprecation signalling on any handler tagged with `@Deprecated(...)`:
 * `Deprecation` (when it became deprecated), `Sunset` (when it may be withdrawn) and a `Link` header
 * pointing at the successor + the policy. Transport-level signal, so a consumer sees the sunset coming
 * without reading the docs; the endpoint still responds normally until the sunset date.
 */
@Injectable()
export class DeprecationInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const meta = this.reflector.get<DeprecationMeta | undefined>(DEPRECATION_KEY, context.getHandler());
    if (meta) {
      const res = context.switchToHttp().getResponse<Response>();
      res.setHeader('Deprecation', new Date(meta.since).toUTCString());
      res.setHeader('Sunset', new Date(meta.sunset).toUTCString());
      const links: string[] = [];
      if (meta.successor) links.push(`<${meta.successor}>; rel="successor-version"`);
      if (meta.policy) links.push(`<${meta.policy}>; rel="deprecation"`);
      if (links.length) res.setHeader('Link', links.join(', '));
    }
    return next.handle();
  }
}
