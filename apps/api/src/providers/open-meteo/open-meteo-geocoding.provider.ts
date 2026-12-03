import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { ATMOS_ERROR_CODES, type Location } from '@atmos/shared';
import { AtmosException } from '../../common/errors/atmos.exception';
import { APP_CONFIG, type AppConfig } from '../../config/env.config';
import type {
  GeocodingProvider,
  GeocodingSearchParams,
} from '../../locations/interfaces/geocoding-provider.interface';
import { OpenMeteoHttpClient } from './open-meteo.http';
import { openMeteoGeocodeResponseSchema } from './open-meteo.schemas';

@Injectable()
export class OpenMeteoGeocodingProvider implements GeocodingProvider {
  private readonly logger = new Logger(OpenMeteoGeocodingProvider.name);

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly http: OpenMeteoHttpClient,
  ) {}

  async searchLocations(params: GeocodingSearchParams): Promise<Location[]> {
    const baseUrl = this.config.OPEN_METEO_GEOCODING_BASE_URL.replace(/\/+$/, '');
    const url = new URL(`${baseUrl}/search`);
    url.searchParams.set('name', params.query);
    url.searchParams.set('count', String(params.limit));
    url.searchParams.set('language', params.language);
    url.searchParams.set('format', 'json');
    if (params.countryCode) {
      url.searchParams.set('countryCode', params.countryCode);
    }

    const raw = await this.http.getJson(
      url,
      ATMOS_ERROR_CODES.GEOCODING_PROVIDER_ERROR,
      'Geocoding provider',
    );

    const parsed = openMeteoGeocodeResponseSchema.safeParse(raw);
    if (!parsed.success) {
      this.logger.warn(
        { issues: parsed.error.issues.slice(0, 3) },
        'Open-Meteo geocoding payload failed schema validation',
      );
      throw new AtmosException({
        status: HttpStatus.BAD_GATEWAY,
        code: ATMOS_ERROR_CODES.GEOCODING_PROVIDER_ERROR,
        title: 'Invalid geocoding response',
        detail: 'Geocoding provider returned an unexpected payload.',
      });
    }

    const items = parsed.data.results ?? [];
    return items.map((item) => ({
      externalId: `open-meteo:${item.id}`,
      name: item.name,
      admin1: item.admin1 ?? null,
      country: item.country ?? item.country_code.toUpperCase(),
      countryCode: item.country_code.toUpperCase(),
      latitude: item.latitude,
      longitude: item.longitude,
      timezone: item.timezone ?? 'UTC',
    }));
  }
}
