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
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatHourShort } from '@/lib/utils';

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

  const tooltipStyle = {
    backgroundColor: 'var(--popover)',
    borderColor: 'var(--border)',
    color: 'var(--popover-foreground)',
    borderRadius: '0.5rem',
    fontSize: '12px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
  };

  return (
    <section aria-label="Weather charts" className="h-full">
      <Card className="h-full">
        <CardHeader>
          <CardTitle>
            <h2 className="text-base font-semibold tracking-tight">24-Hour Trends</h2>
          </CardTitle>
          <CardDescription>
            {activeTab === 'temperature'
              ? `Temperature & Feels-Like (${units.temperature})`
              : `Precipitation (${units.precipitation}) & Chance (%)`}
          </CardDescription>
          <CardAction>
            <Tabs
              value={activeTab}
              onValueChange={(value) => setActiveTab(value as 'temperature' | 'precipitation')}
            >
              <TabsList aria-label="Chart metric selection">
                <TabsTrigger value="temperature">Temperature</TabsTrigger>
                <TabsTrigger value="precipitation">Precipitation</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-1 flex-col justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            {activeTab === 'temperature' ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-sky-500" />
                  Temperature ({units.temperature})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-amber-500" />
                  Feels like ({units.temperature})
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm bg-sky-400" />
                  Chance (%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-blue-600" />
                  Amount ({units.precipitation})
                </span>
              </>
            )}
          </div>

          <div className="h-72 w-full">
            {activeTab === 'temperature' ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--chart-1)" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="var(--chart-1)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                    strokeOpacity={0.7}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    interval={2}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    unit={units.temperature}
                    width={48}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="temperature"
                    name={`Temp (${units.temperature})`}
                    stroke="var(--chart-1)"
                    strokeWidth={2.5}
                    fill="url(#tempFill)"
                  />
                  <Line
                    type="monotone"
                    dataKey="feelsLike"
                    name={`Feels Like (${units.temperature})`}
                    stroke="var(--chart-2)"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="var(--border)"
                    strokeOpacity={0.7}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    interval={2}
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    unit="%"
                    domain={[0, 100]}
                    width={44}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                    unit={units.precipitation}
                    width={48}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    yAxisId="left"
                    dataKey="probability"
                    name="Chance (%)"
                    fill="var(--chart-1)"
                    radius={[4, 4, 0, 0]}
                    opacity={0.75}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="precipitation"
                    name={`Amount (${units.precipitation})`}
                    stroke="var(--chart-3)"
                    strokeWidth={2.5}
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
