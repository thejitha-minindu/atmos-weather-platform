import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Location } from '@atmos/shared';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

const COMPASS_POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export function degreesToCompass(degrees: number): string {
  const index = Math.round(((degrees % 360) / 45)) % 8;
  return COMPASS_POINTS[index] ?? 'N';
}

export function getUvRisk(uv: number | null): { label: string; className: string } {
  if (uv === null) {
    return { label: 'N/A', className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' };
  }
  if (uv < 3) {
    return { label: 'Low', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' };
  }
  if (uv < 6) {
    return { label: 'Moderate', className: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' };
  }
  if (uv < 8) {
    return { label: 'High', className: 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300' };
  }
  if (uv < 11) {
    return { label: 'Very High', className: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' };
  }
  return { label: 'Extreme', className: 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300' };
}

/**
 * Formats an ISO timestamp with explicit location offset (e.g. "2026-08-30T14:15:00+05:30")
 * in that location's local clock without converting to the browser's timezone.
 */
export function formatLocationClock(isoWithOffset: string): string {
  const match = isoWithOffset.match(/T(\d{2}):(\d{2})/);
  if (!match) return isoWithOffset;
  const hour24 = Number(match[1]);
  const minute = match[2];
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minute} ${suffix}`;
}

export function formatHourShort(isoWithOffset: string): string {
  const match = isoWithOffset.match(/T(\d{2}):/);
  if (!match) return isoWithOffset;
  const hour24 = Number(match[1]);
  const suffix = hour24 >= 12 ? 'p' : 'a';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}${suffix}`;
}

export function formatDayLabel(dateYmd: string, index: number): string {
  if (index === 0) return 'Today';
  if (index === 1) return 'Tomorrow';
  const [y, m, d] = dateYmd.split('-').map(Number);
  if (!y || !m || !d) return dateYmd;
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);
}

export const QUICK_PICK_LOCATIONS: readonly Location[] = [
  {
    externalId: 'open-meteo:1248991',
    name: 'Colombo',
    admin1: 'Western Province',
    country: 'Sri Lanka',
    countryCode: 'LK',
    latitude: 6.9271,
    longitude: 79.8612,
    timezone: 'Asia/Colombo',
  },
  {
    externalId: 'open-meteo:2643743',
    name: 'London',
    admin1: 'England',
    country: 'United Kingdom',
    countryCode: 'GB',
    latitude: 51.5074,
    longitude: -0.1278,
    timezone: 'Europe/London',
  },
  {
    externalId: 'open-meteo:1850147',
    name: 'Tokyo',
    admin1: 'Tokyo',
    country: 'Japan',
    countryCode: 'JP',
    latitude: 35.6762,
    longitude: 139.6503,
    timezone: 'Asia/Tokyo',
  },
  {
    externalId: 'open-meteo:5128581',
    name: 'New York',
    admin1: 'New York',
    country: 'United States',
    countryCode: 'US',
    latitude: 40.7128,
    longitude: -74.006,
    timezone: 'America/New_York',
  },
  {
    externalId: 'open-meteo:2147714',
    name: 'Sydney',
    admin1: 'New South Wales',
    country: 'Australia',
    countryCode: 'AU',
    latitude: -33.8688,
    longitude: 151.2093,
    timezone: 'Australia/Sydney',
  },
];
