import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from '@nestjs/common';
import type { Response } from 'express';
import { Observable, tap } from 'rxjs';
import type { AtmosRequest } from '../common/types/request.types';
import { MetricsService } from './metrics.service';

@Injectable()
export class RequestMetricsInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HttpAccess');

  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const request = http.getRequest<AtmosRequest>();
    const response = http.getResponse<Response>();
    const startedAt = performance.now();

    const logCompletion = () => {
      const durationMs = Math.round(performance.now() - startedAt);
      const statusCode = response.statusCode;
      this.metrics.recordHttpRequest(statusCode, durationMs);
      this.logger.log({
        requestId: request.requestId,
        method: request.method,
        route: request.route?.path ?? request.path,
        statusCode,
        durationMs,
        ...(request.atmosCacheStatus ? { cacheStatus: request.atmosCacheStatus } : {}),
        ...(request.atmosProviderDurationMs !== undefined
          ? { providerDurationMs: request.atmosProviderDurationMs }
          : {}),
      });
    };

    return next.handle().pipe(
      tap({
        next: logCompletion,
        error: logCompletion,
      }),
    );
  }
}
