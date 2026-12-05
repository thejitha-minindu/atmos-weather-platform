'use client';

import { Droplets } from 'lucide-react';
import type { HourlyWeather, WeatherUnits } from '@atmos/shared';
import { Badge } from '@/components/ui/badge';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { cn, formatHourShort } from '@/lib/utils';
import { WeatherIcon } from './weather-icon';

interface HourlyForecastStripProps {
  hourly: HourlyWeather[];
  observedAt: string;
  units: WeatherUnits;
}

export function HourlyForecastStrip({ hourly, observedAt, units }: HourlyForecastStripProps) {
  const observedPrefix = observedAt.slice(0, 13);
  const startIdx = Math.max(
    0,
    hourly.findIndex((h) => h.time.slice(0, 13) >= observedPrefix),
  );
  const next24 = hourly.slice(startIdx, startIdx + 24);

  return (
    <section aria-label="Hourly forecast">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-base font-semibold tracking-tight">Next 24 Hours</h2>
          </CardTitle>
          <CardDescription>Hour-by-hour temperature and precipitation outlook</CardDescription>
          <CardAction>
            <Badge variant="outline" className="text-[11px] font-normal text-muted-foreground">
              Scroll →
            </Badge>
          </CardAction>
        </CardHeader>

        <CardContent>
          <ScrollArea className="w-full whitespace-nowrap">
            <div className="flex w-max gap-2.5 pb-3">
              {next24.map((item, idx) => {
                const isNow = idx === 0;
                return (
                  <div
                    key={item.time}
                    className={cn(
                      'flex w-[84px] flex-col items-center rounded-lg border px-3 py-3 text-center transition-colors',
                      isNow
                        ? 'border-primary/40 bg-primary/8 shadow-xs'
                        : 'bg-muted/30 hover:bg-muted/60',
                    )}
                  >
                    <span
                      className={cn(
                        'text-xs font-medium tabular-nums',
                        isNow ? 'text-primary font-semibold' : 'text-muted-foreground',
                      )}
                    >
                      {isNow ? 'Now' : formatHourShort(item.time)}
                    </span>
                    <WeatherIcon
                      conditionKey={item.condition.key}
                      isDay={item.isDay}
                      className="my-2.5 size-6"
                    />
                    <span className="text-sm font-semibold tabular-nums text-foreground">
                      {Math.round(item.temperature)}
                      {units.temperature}
                    </span>
                    <span className="mt-1 flex items-center gap-0.5 text-[11px] tabular-nums text-sky-600 dark:text-sky-400">
                      <Droplets className="size-3" />
                      {item.precipitationProbability !== null
                        ? `${item.precipitationProbability}%`
                        : '—'}
                    </span>
                  </div>
                );
              })}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </CardContent>
      </Card>
    </section>
  );
}
