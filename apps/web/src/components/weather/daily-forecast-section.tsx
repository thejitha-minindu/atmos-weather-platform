'use client';

import { Droplets, Wind } from 'lucide-react';
import type { DailyWeather, WeatherUnits } from '@atmos/shared';
import { cn, formatDayLabel } from '@/lib/utils';
import { WeatherIcon } from './weather-icon';

interface DailyForecastSectionProps {
  daily: DailyWeather[];
  units: WeatherUnits;
  forecastDays: 7 | 16;
  onChangeForecastDays: (days: 7 | 16) => void;
}

export function DailyForecastSection({
  daily,
  units,
  forecastDays,
  onChangeForecastDays,
}: DailyForecastSectionProps) {
  const minAcrossRange = Math.min(...daily.map((d) => d.temperatureMin));
  const maxAcrossRange = Math.max(...daily.map((d) => d.temperatureMax));
  const span = Math.max(1, maxAcrossRange - minAcrossRange);

  return (
    <section
      aria-label="Daily weather forecast"
      className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {forecastDays}-Day Forecast
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Daily high/low range, precipitation, UV max, and peak wind
          </p>
        </div>

        <div
          role="group"
          aria-label="Forecast range"
          className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
        >
          {([7, 16] as const).map((days) => (
            <button
              key={days}
              type="button"
              aria-pressed={forecastDays === days}
              onClick={() => onChangeForecastDays(days)}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                forecastDays === days
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
              )}
            >
              {days} Days
            </button>
          ))}
        </div>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {daily.map((day, index) => {
          const leftPct = ((day.temperatureMin - minAcrossRange) / span) * 100;
          const widthPct = Math.max(6, ((day.temperatureMax - day.temperatureMin) / span) * 100);

          return (
            <div
              key={day.date}
              className="grid grid-cols-12 items-center gap-2 py-3 text-sm"
            >
              <div className="col-span-4 sm:col-span-3">
                <div className="font-medium text-slate-900 dark:text-white">
                  {formatDayLabel(day.date, index)}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {day.condition.label}
                </div>
              </div>

              <div className="col-span-2 flex items-center gap-2 sm:col-span-2">
                <WeatherIcon conditionKey={day.condition.key} isDay className="h-5 w-5" />
                <span className="flex items-center gap-0.5 text-xs text-sky-600 dark:text-sky-400">
                  <Droplets className="h-3 w-3" />
                  {day.precipitationProbabilityMax !== null
                    ? `${day.precipitationProbabilityMax}%`
                    : '—'}
                </span>
              </div>

              <div className="col-span-6 flex items-center gap-2 sm:col-span-4">
                <span className="w-9 text-right text-xs text-slate-500 dark:text-slate-400">
                  {Math.round(day.temperatureMin)}°
                </span>
                <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-sky-400 via-amber-400 to-orange-500"
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  />
                </div>
                <span className="w-9 text-xs font-semibold text-slate-900 dark:text-white">
                  {Math.round(day.temperatureMax)}°
                </span>
              </div>

              <div className="hidden items-center justify-end gap-3 text-xs text-slate-500 dark:text-slate-400 sm:col-span-3 sm:flex">
                <span className="flex items-center gap-1" title="Peak wind speed">
                  <Wind className="h-3.5 w-3.5" />
                  {Math.round(day.windSpeedMax)} {units.windSpeed}
                </span>
                <span title="Max UV index">
                  UV {day.uvIndexMax !== null ? Math.round(day.uvIndexMax) : '—'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
