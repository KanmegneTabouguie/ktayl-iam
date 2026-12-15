import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

/**
 * Global exception filter — standardises EVERY error body to `{ error: { code, message, details } }`
 * (REST best practice). HTTP status codes are kept as-is (they're already semantic: 400/401/403/404/409/422);
 * validation failures (ValidationPipe → message array) become `details`. Unexpected (non-HTTP) errors are
 * logged server-side and returned as a generic 500 so internals never leak to the client.
 */
interface ErrorBody {
  error: { code: number; message: string; details?: { issue: string }[] };
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly log = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    // A guard/handler may already have sent a response (e.g. the OIDC guard redirects on an auth error,
    // then returning false raises ForbiddenException). Don't double-send → avoids "headers already sent".
    if (res.headersSent) return;
    const isHttp = exception instanceof HttpException;
    const code = isHttp ? exception.getStatus() : 500;
    let message = 'Internal server error';
    let details: { issue: string }[] | undefined;

    if (isHttp) {
      const resp = exception.getResponse();
      if (typeof resp === 'string') {
        message = resp;
      } else {
        const r = resp as { message?: string | string[]; error?: string };
        if (Array.isArray(r.message)) {
          message = 'Validation failed';
          details = r.message.map((issue) => ({ issue }));
        } else {
          message = r.message ?? r.error ?? exception.message;
        }
      }
    } else {
      // Log the real error (stack) but never expose it.
      this.log.error(exception instanceof Error ? exception.stack : String(exception));
    }

    const body: ErrorBody = { error: { code, message, ...(details ? { details } : {}) } };
    res.status(code).json(body);
  }
}
