import { Module } from '@nestjs/common';
import { GEOCODING_PROVIDER } from '../../locations/interfaces/geocoding-provider.interface';
import { WEATHER_PROVIDER } from '../../weather/interfaces/weather-provider.interface';
import { OpenMeteoGeocodingProvider } from './open-meteo-geocoding.provider';
import { OpenMeteoHttpClient } from './open-meteo.http';
import { OpenMeteoWeatherProvider } from './open-meteo-weather.provider';

@Module({
  providers: [
    OpenMeteoHttpClient,
    OpenMeteoGeocodingProvider,
    OpenMeteoWeatherProvider,
    {
      provide: GEOCODING_PROVIDER,
      useExisting: OpenMeteoGeocodingProvider,
    },
    {
      provide: WEATHER_PROVIDER,
      useExisting: OpenMeteoWeatherProvider,
    },
  ],
  exports: [GEOCODING_PROVIDER, WEATHER_PROVIDER],
})
export class OpenMeteoModule {}
