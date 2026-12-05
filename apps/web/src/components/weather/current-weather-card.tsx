'use client';

import {
  CloudRain,
  Compass,
  Droplets,
  MapPin,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  Wind,
} from 'lucide-react';
import type { Location, WeatherData } from '@atmos/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn, degreesToCompass, formatLocationClock, getUvRisk } from '@/lib/utils';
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

  const favoriteLabel = isFavorite
    ? `Remove ${location.name} from favorites`
    : isAuthenticated
      ? `Save ${location.name} to favorites`
      : 'Sign in to save favorites';

  return (
    <section aria-label="Current weather conditions">
      <Card className="relative overflow-hidden py-0">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-br from-primary/12 via-primary/4 to-transparent dark:from-primary/18 dark:via-primary/6"
        />

        <CardContent className="relative p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            {/* Location identity & metadata */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  {location.name}
                </h1>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant={isFavorite ? 'secondary' : 'outline'}
                      size="icon-sm"
                      onClick={onToggleFavorite}
                      disabled={isFavoriteBusy}
                      aria-label={favoriteLabel}
                      className={cn(
                        'rounded-full',
                        isFavorite &&
                          'border-amber-300/80 bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 dark:border-amber-500/40 dark:text-amber-400',
                      )}
                    >
                      <Star className={cn('size-4', isFavorite && 'fill-current')} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {isFavorite
                      ? 'Remove from favorites'
                      : isAuthenticated
                        ? 'Save to favorites'
                        : 'Sign in to save favorites'}
                  </TooltipContent>
                </Tooltip>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5 text-primary" />
                  {[location.admin1, location.country].filter(Boolean).join(', ') || 'Coordinates'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  Updated {formatLocationClock(current.observedAt)}
                </span>
                <Badge variant="outline" className="font-mono text-[11px] font-normal">
                  {weather.location.timezone}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Badge variant="secondary" className="gap-1 font-medium">
                  <Thermometer className="size-3 text-primary" />
                  Feels like{' '}
                  <span className="tabular-nums">
                    {Math.round(current.feelsLike)}
                    {units.temperature}
                  </span>
                </Badge>
                {today && (
                  <Badge variant="outline" className="tabular-nums font-medium">
                    H: {Math.round(today.temperatureMax)}° · L: {Math.round(today.temperatureMin)}°
                  </Badge>
                )}
              </div>
            </div>

            {/* Hero temperature reading */}
            <div className="flex items-center gap-5 rounded-xl border bg-background/80 px-5 py-4 shadow-xs backdrop-blur-xs">
              <div className="flex size-16 items-center justify-center rounded-xl bg-primary/10">
                <WeatherIcon
                  conditionKey={current.condition.key}
                  isDay={current.isDay}
                  className="size-11"
                />
              </div>
              <div>
                <div className="flex items-baseline gap-1 text-5xl font-bold tracking-tight tabular-nums text-foreground">
                  <span>{Math.round(current.temperature)}</span>
                  <span className="text-2xl font-medium text-muted-foreground">
                    {units.temperature}
                  </span>
                </div>
                <p className="mt-0.5 text-sm font-medium text-muted-foreground">
                  {current.condition.label}
                </p>
              </div>
            </div>
          </div>

          <Separator className="my-6" />

          {/* Atmospheric metrics grid */}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-lg border bg-muted/35 p-3.5 transition-colors hover:bg-muted/55">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Droplets className="size-3.5 text-sky-500" />
                Humidity
              </dt>
              <dd className="mt-2 text-xl font-semibold tracking-tight tabular-nums">
                {current.humidity}%
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">Relative</p>
            </div>

            <div className="rounded-lg border bg-muted/35 p-3.5 transition-colors hover:bg-muted/55">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Wind className="size-3.5 text-teal-500" />
                Wind & Gusts
              </dt>
              <dd className="mt-2 text-xl font-semibold tracking-tight tabular-nums">
                {current.windSpeed}{' '}
                <span className="text-xs font-normal text-muted-foreground">{units.windSpeed}</span>
              </dd>
              <p className="mt-0.5 flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
                <Compass className="size-3 shrink-0" />
                {degreesToCompass(current.windDirection)} · Gust {current.windGust}
              </p>
            </div>

            <div className="rounded-lg border bg-muted/35 p-3.5 transition-colors hover:bg-muted/55">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <CloudRain className="size-3.5 text-blue-500" />
                Rain / Precip
              </dt>
              <dd className="mt-2 text-xl font-semibold tracking-tight tabular-nums">
                {current.rain}{' '}
                <span className="text-xs font-normal text-muted-foreground">
                  {units.precipitation}
                </span>
              </dd>
              <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                Chance: {currentPrecipProb !== null ? `${currentPrecipProb}%` : '—'}
              </p>
            </div>

            <div className="rounded-lg border bg-muted/35 p-3.5 transition-colors hover:bg-muted/55">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Sun className="size-3.5 text-amber-500" />
                UV Index
              </dt>
              <dd className="mt-2 flex items-center gap-2 text-xl font-semibold tracking-tight tabular-nums">
                <span>{current.uvIndex !== null ? current.uvIndex : '—'}</span>
                <Badge className={cn('border-transparent text-[11px]', uvRisk.className)}>
                  {uvRisk.label}
                </Badge>
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">Solar exposure</p>
            </div>

            <div className="rounded-lg border bg-muted/35 p-3.5 transition-colors hover:bg-muted/55">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Sunrise className="size-3.5 text-orange-400" />
                Sunrise
              </dt>
              <dd className="mt-2 text-xl font-semibold tracking-tight tabular-nums">
                {today ? formatLocationClock(today.sunrise) : '—'}
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">Local time</p>
            </div>

            <div className="rounded-lg border bg-muted/35 p-3.5 transition-colors hover:bg-muted/55">
              <dt className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Sunset className="size-3.5 text-rose-400" />
                Sunset
              </dt>
              <dd className="mt-2 text-xl font-semibold tracking-tight tabular-nums">
                {today ? formatLocationClock(today.sunset) : '—'}
              </dd>
              <p className="mt-0.5 text-xs text-muted-foreground">Local time</p>
            </div>
          </dl>
        </CardContent>
      </Card>
    </section>
  );
}
