'use client';

import { Droplets, Wind } from 'lucide-react';
import type { DailyWeather, WeatherUnits } from '@atmos/shared';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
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
    <section aria-label="Daily weather forecast" className="h-full">
      <Card className="h-full">
        <CardHeader>
          <CardTitle>
            <h2 className="text-base font-semibold tracking-tight">{forecastDays}-Day Forecast</h2>
          </CardTitle>
          <CardDescription>Daily temperature range, rain probability & peak wind</CardDescription>
          <CardAction>
            <div
              role="group"
              aria-label="Forecast range"
              className="inline-flex rounded-lg bg-muted p-[3px]"
            >
              {([7, 16] as const).map((days) => (
                <Button
                  key={days}
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-pressed={forecastDays === days}
                  onClick={() => onChangeForecastDays(days)}
                  className={cn(
                    'h-7 rounded-md px-2.5 text-xs',
                    forecastDays === days
                      ? 'bg-background text-foreground shadow-xs hover:bg-background'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {days} Days
                </Button>
              ))}
            </div>
          </CardAction>
        </CardHeader>

        <CardContent>
          <div className="space-y-1">
            {daily.map((day, index) => {
              const leftPct = ((day.temperatureMin - minAcrossRange) / span) * 100;
              const widthPct = Math.max(8, ((day.temperatureMax - day.temperatureMin) / span) * 100);

              return (
                <div key={day.date}>
                  {index > 0 && <Separator className="my-1 opacity-60" />}
                  <div className="grid grid-cols-12 items-center gap-2 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted/40">
                    <div className="col-span-4 min-w-0">
                      <div className="truncate font-medium text-foreground">
                        {formatDayLabel(day.date, index)}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {day.condition.label}
                      </div>
                    </div>

                    <div className="col-span-3 flex items-center gap-1.5">
                      <WeatherIcon
                        conditionKey={day.condition.key}
                        isDay
                        className="size-5 shrink-0"
                      />
                      <span className="flex items-center gap-0.5 text-xs tabular-nums text-sky-600 dark:text-sky-400">
                        <Droplets className="size-3 shrink-0" />
                        {day.precipitationProbabilityMax !== null
                          ? `${day.precipitationProbabilityMax}%`
                          : '—'}
                      </span>
                    </div>

                    <div className="col-span-5 flex items-center gap-2">
                      <span className="w-7 text-right text-xs tabular-nums text-muted-foreground">
                        {Math.round(day.temperatureMin)}°
                      </span>
                      <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-sky-400 via-amber-400 to-orange-500"
                          style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        />
                      </div>
                      <span className="w-7 text-xs font-semibold tabular-nums text-foreground">
                        {Math.round(day.temperatureMax)}°
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-3 px-2 pb-1 text-[11px] tabular-nums text-muted-foreground sm:hidden">
                    <span className="flex items-center gap-1">
                      <Wind className="size-3" />
                      {Math.round(day.windSpeedMax)} {units.windSpeed}
                    </span>
                    <span>UV {day.uvIndexMax !== null ? Math.round(day.uvIndexMax) : '—'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
