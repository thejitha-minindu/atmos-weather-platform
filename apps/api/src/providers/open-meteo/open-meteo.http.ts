import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ATMOS_ERROR_CODES, type AtmosErrorCode } from '@atmos/shared';
import { AtmosException } from '../../common/errors/atmos.exception';
import { APP_CONFIG, type AppConfig } from '../../config/env.config';
import { MetricsService } from '../../observability/metrics.service';

@Injectable()
export class OpenMeteoHttpClient {
  private readonly logger = new Logger(OpenMeteoHttpClient.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly metrics: MetricsService,
  ) {}

  async getJson(url: URL, errorCode: AtmosErrorCode, providerLabel: string): Promise<unknown> {
    const startedAt = performance.now();
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'AtmosWeatherPlatform/1.0',
        },
        signal: AbortSignal.timeout(this.config.OPEN_METEO_TIMEOUT_MS),
      });

      const durationMs = Math.round(performance.now() - startedAt);

      if (!response.ok) {
        this.metrics.recordProviderCall(durationMs, true);
        this.logger.warn(
          { provider: providerLabel, status: response.status, durationMs },
          'Upstream provider returned non-2xx status',
        );
        throw new AtmosException({
          status: HttpStatus.BAD_GATEWAY,
          code: errorCode,
          title: 'Upstream provider error',
          detail: `${providerLabel} is temporarily unable to fulfill the request.`,
        });
      }

      const json: unknown = await response.json();
      this.metrics.recordProviderCall(durationMs, false);
      return json;
    } catch (error) {
      if (error instanceof AtmosException) {
        throw error;
      }

      const durationMs = Math.round(performance.now() - startedAt);
      this.metrics.recordProviderCall(durationMs, true);

      const isTimeout =
        error instanceof Error &&
        (error.name === 'TimeoutError' || error.name === 'AbortError');

      if (isTimeout) {
        this.logger.warn({ provider: providerLabel, durationMs }, 'Upstream provider timed out');
        throw new AtmosException({
          status: HttpStatus.GATEWAY_TIMEOUT,
          code: ATMOS_ERROR_CODES.PROVIDER_TIMEOUT,
          title: 'Upstream provider timeout',
          detail: `${providerLabel} did not respond in time.`,
        });
      }

      this.logger.warn(
        {
          provider: providerLabel,
          durationMs,
          err: error instanceof Error ? error.message : String(error),
        },
        'Upstream provider network/parsing error',
      );
      throw new AtmosException({
        status: HttpStatus.BAD_GATEWAY,
        code: errorCode,
        title: 'Upstream provider error',
        detail: `${providerLabel} could not be reached.`,
      });
    }
  }
}
