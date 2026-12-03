import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import type {
  ApiSuccessResponse,
  HealthLivenessData,
  HealthReadinessData,
} from '@atmos/shared';
import { CacheService } from '../cache/cache.service';
import { RateLimitTier } from '../common/decorators/rate-limit-tier.decorator';
import { PrismaService } from '../database/prisma.service';
import { MetricsService } from '../observability/metrics.service';

@ApiTags('Health')
@RateLimitTier('skip')
@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly metrics: MetricsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Service liveness check (zero external dependencies)' })
  @ApiResponse({ status: 200, description: 'NestJS process is responsive' })
  liveness(): ApiSuccessResponse<HealthLivenessData> {
    return {
      data: {
        status: 'ok',
        timestamp: new Date().toISOString(),
      },
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Readiness check for PostgreSQL and Redis dependencies' })
  @ApiResponse({ status: 200, description: 'All required dependencies are reachable' })
  @ApiResponse({ status: 503, description: 'One or more dependencies are unavailable' })
  async readiness(@Res() res: Response): Promise<void> {
    const [postgresUp, redisUp] = await Promise.all([
      this.prisma.ping(),
      this.cache.ping(),
    ]);

    const ready = postgresUp && redisUp;
    const payload: ApiSuccessResponse<HealthReadinessData> = {
      data: {
        status: ready ? 'ready' : 'degraded',
        checks: {
          postgres: postgresUp ? 'up' : 'down',
          redis: redisUp ? 'up' : 'down',
        },
        timestamp: new Date().toISOString(),
      },
    };

    res.status(ready ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE).json(payload);
  }

  @Get('metrics')
  @ApiOperation({ summary: 'Lightweight in-process observability counters and latency snapshot' })
  metricsSnapshot() {
    return {
      data: this.metrics.getSnapshot(),
    };
  }
}
