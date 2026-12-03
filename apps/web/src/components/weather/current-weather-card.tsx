'use client';

import {
  CloudRain,
  Compass,
  Droplets,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Wind,
} from 'lucide-react';
import type { Location, WeatherData } from '@atmos/shared';
import {
  cn,
  degreesToCompass,
  formatLocationClock,
  getUvRisk,
} from '@/lib/utils';
import { WeatherIcon } from './weather-icon';

interface CurrentWeatherCardProps {
  location: Location;
  weather: WeatherData;
  isFavorite: boolean;
  isFavoriteBusy: boolean;
  isAuthenticated: boolean;
  onToggleFavorite: () => void;
}

export function CurrentWeatherCard({
  location,
  weather,
  isFavorite,
  isFavoriteBusy,
  isAuthenticated,
  onToggleFavorite,
}: CurrentWeatherCardProps) {
  const { current, units, daily, hourly } = weather;
  const today = daily[0];
  const currentPrecipProb =
    hourly[0]?.precipitationProbability ?? today?.precipitationProbabilityMax ?? null;
  const uvRisk = getUvRisk(current.uvIndex);

  return (
    <section
      aria-label="Current weather conditions"
      className="relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-br from-sky-50 via-white to-indigo-50/70 p-6 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-sky-950/40 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              {location.name}
            </h1>
            <button
              type="button"
              onClick={onToggleFavorite}
              disabled={isFavoriteBusy}
              aria-label={
                isFavorite
                  ? `Remove ${location.name} from favorites`
                  : isAuthenticated
                    ? `Save ${location.name} to favorites`
                    : 'Sign in to save favorites'
              }
              title={
                isFavorite
                  ? 'Remove from favorites'
                  : isAuthenticated
                    ? 'Save to favorites'
                    : 'Sign in to save favorites'
              }
              className={cn(
                'inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500',
                isFavorite
                  ? 'border-amber-300 bg-amber-50 text-amber-500 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-400'
                  : 'border-slate-200 bg-white/80 text-slate-400 hover:border-slate-300 hover:text-amber-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-400 dark:hover:text-amber-400',
              )}
            >
              <Star className={cn('h-4 w-4', isFavorite && 'fill-current')} />
            </button>
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {[location.admin1, location.country].filter(Boolean).join(', ')} ·{' '}
            <span>Updated {formatLocationClock(current.observedAt)}</span> ({weather.location.timezone})
          </p>
        </div>

        <div className="flex items-center gap-4">
          <WeatherIcon
            conditionKey={current.condition.key}
            isDay={current.isDay}
            className="h-14 w-14 sm:h-16 sm:w-16"
          />
          <div className="text-right">
            <div className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
              {Math.round(current.temperature)}
              <span className="text-2xl font-medium text-slate-500 dark:text-slate-400">
                {units.temperature}
              </span>
            </div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {current.condition.label}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Feels like {Math.round(current.feelsLike)}
              {units.temperature}
              {today
                ? ` · H: ${Math.round(today.temperatureMax)}° L: ${Math.round(today.temperatureMin)}°`
                : ''}
            </p>
          </div>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-slate-200/70 bg-white/75 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Droplets className="h-3.5 w-3.5 text-sky-500" />
            Humidity
          </dt>
          <dd className="mt-1.5 text-lg font-semibold">{current.humidity}%</dd>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white/75 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Wind className="h-3.5 w-3.5 text-teal-500" />
            Wind & Gusts
          </dt>
          <dd className="mt-1.5 text-lg font-semibold">
            {current.windSpeed} <span className="text-xs font-normal">{units.windSpeed}</span>
          </dd>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <Compass className="h-3 w-3" />
            {degreesToCompass(current.windDirection)} ({current.windDirection}°) · Gust{' '}
            {current.windGust}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white/75 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <CloudRain className="h-3.5 w-3.5 text-blue-500" />
            Rain / Precip
          </dt>
          <dd className="mt-1.5 text-lg font-semibold">
            {current.rain} <span className="text-xs font-normal">{units.precipitation}</span>
          </dd>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Chance: {currentPrecipProb !== null ? `${currentPrecipProb}%` : '—'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white/75 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Sun className="h-3.5 w-3.5 text-amber-500" />
            UV Index
          </dt>
          <dd className="mt-1.5 flex items-center gap-2 text-lg font-semibold">
            <span>{current.uvIndex !== null ? current.uvIndex : '—'}</span>
            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', uvRisk.className)}>
              {uvRisk.label}
            </span>
          </dd>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white/75 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Sunrise className="h-3.5 w-3.5 text-orange-400" />
            Sunrise
          </dt>
          <dd className="mt-1.5 text-lg font-semibold">
            {today ? formatLocationClock(today.sunrise) : '—'}
          </dd>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white/75 p-3.5 dark:border-slate-800 dark:bg-slate-950/50">
          <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Sunset className="h-3.5 w-3.5 text-rose-400" />
            Sunset
          </dt>
          <dd className="mt-1.5 text-lg font-semibold">
            {today ? formatLocationClock(today.sunset) : '—'}
          </dd>
        </div>
      </dl>
    </section>
  );
}
