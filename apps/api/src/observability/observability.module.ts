import { Global, Module } from '@nestjs/common';
import { MetricsService } from './metrics.service';
import { RequestMetricsInterceptor } from './request-metrics.interceptor';

@Global()
@Module({
  providers: [MetricsService, RequestMetricsInterceptor],
  exports: [MetricsService, RequestMetricsInterceptor],
})
export class ObservabilityModule {}
