import type { Location } from '@atmos/shared';

export interface GeocodingSearchParams {
  query: string;
  limit: number;
  language: string;
  countryCode?: string;
}

export interface GeocodingProvider {
  searchLocations(params: GeocodingSearchParams): Promise<Location[]>;
}

export const GEOCODING_PROVIDER = Symbol('GEOCODING_PROVIDER');
