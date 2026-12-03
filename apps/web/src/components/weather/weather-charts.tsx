'use client';

import { useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HourlyWeather, WeatherUnits } from '@atmos/shared';
import { cn, formatHourShort } from '@/lib/utils';

interface WeatherChartsProps {
  hourly: HourlyWeather[];
  observedAt: string;
  units: WeatherUnits;
}

export function WeatherCharts({ hourly, observedAt, units }: WeatherChartsProps) {
  const [activeTab, setActiveTab] = useState<'temperature' | 'precipitation'>('temperature');

  const observedPrefix = observedAt.slice(0, 13);
  const startIdx = Math.max(
    0,
    hourly.findIndex((h) => h.time.slice(0, 13) >= observedPrefix),
  );
  const chartData = hourly.slice(startIdx, startIdx + 24).map((item) => ({
    label: formatHourShort(item.time),
    temperature: item.temperature,
    feelsLike: item.feelsLike,
    precipitation: item.precipitation,
    probability: item.precipitationProbability ?? 0,
  }));

  return (
    <section
      aria-label="Weather charts"
      className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            24-Hour Trends
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {activeTab === 'temperature'
              ? `Temperature & Feels-Like (${units.temperature})`
              : `Precipitation (${units.precipitation}) & Chance (%)`}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Chart metric selection"
          className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'temperature'}
            onClick={() => setActiveTab('temperature')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
              activeTab === 'temperature'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
            )}
          >
            Temperature
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'precipitation'}
            onClick={() => setActiveTab('precipitation')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
              activeTab === 'precipitation'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
            )}
          >
            Precipitation
          </button>
        </div>
      </div>

      <div className="h-64 w-full">
        {activeTab === 'temperature' ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={2} />
              <YAxis tick={{ fontSize: 11 }} unit={units.temperature} width={48} />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: 'rgba(148,163,184,0.3)',
                  fontSize: '12px',
                }}
              />
              <Area
                type="monotone"
                dataKey="temperature"
                name={`Temp (${units.temperature})`}
                stroke="#0ea5e9"
                strokeWidth={2.5}
                fill="url(#tempFill)"
              />
              <Line
                type="monotone"
                dataKey="feelsLike"
                name={`Feels Like (${units.temperature})`}
                stroke="#f59e0b"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.18} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={2} />
              <YAxis yAxisId="left" tick={{ fontSize: 11 }} unit="%" domain={[0, 100]} width={44} />
              <YAxis
                yAxisId="right"
                orientation="right"
                tick={{ fontSize: 11 }}
                unit={units.precipitation}
                width={48}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: 'rgba(148,163,184,0.3)',
                  fontSize: '12px',
                }}
              />
              <Bar
                yAxisId="left"
                dataKey="probability"
                name="Chance (%)"
                fill="#38bdf8"
                radius={[6, 6, 0, 0]}
                opacity={0.75}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="precipitation"
                name={`Amount (${units.precipitation})`}
                stroke="#2563eb"
                strokeWidth={2.5}
                dot={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}
