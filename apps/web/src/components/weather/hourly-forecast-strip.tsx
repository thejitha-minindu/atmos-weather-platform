'use client';

import { Droplets } from 'lucide-react';
import type { HourlyWeather, WeatherUnits } from '@atmos/shared';
import { formatHourShort } from '@/lib/utils';
import { WeatherIcon } from './weather-icon';

interface HourlyForecastStripProps {
  hourly: HourlyWeather[];
  observedAt: string;
  units: WeatherUnits;
}

export function HourlyForecastStrip({ hourly, observedAt, units }: HourlyForecastStripProps) {
  // Start near the current observed hour and show the next 24 hours
  const observedPrefix = observedAt.slice(0, 13);
  const startIdx = Math.max(
    0,
    hourly.findIndex((h) => h.time.slice(0, 13) >= observedPrefix),
  );
  const next24 = hourly.slice(startIdx, startIdx + 24);

  return (
    <section
      aria-label="Hourly forecast"
      className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Next 24 Hours
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">Scroll horizontally</span>
      </div>

      <div className="flex gap-2.5 overflow-x-auto pb-2">
        {next24.map((item, idx) => (
          <div
            key={item.time}
            className="flex min-w-[78px] flex-col items-center rounded-2xl border border-slate-100 bg-slate-50/80 px-3 py-3 text-center dark:border-slate-800 dark:bg-slate-950/60"
          >
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {idx === 0 ? 'Now' : formatHourShort(item.time)}
            </span>
            <WeatherIcon
              conditionKey={item.condition.key}
              isDay={item.isDay}
              className="my-2.5 h-6 w-6"
            />
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {Math.round(item.temperature)}
              {units.temperature}
            </span>
            <span className="mt-1 flex items-center gap-0.5 text-[11px] text-sky-600 dark:text-sky-400">
              <Droplets className="h-3 w-3" />
              {item.precipitationProbability !== null ? `${item.precipitationProbability}%` : '—'}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
