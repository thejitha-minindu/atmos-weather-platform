'use client';

import {
  AlertCircle,
  AlertTriangle,
  CloudSun,
  Compass,
  Loader2,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Star,
  Sun,
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useMemo, useState } from 'react';
import type { Location, ThemePreference } from '@atmos/shared';
import { LocationSearch } from '@/components/search/location-search';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { AuthDialog } from '@/components/user/auth-dialog';
import { CurrentWeatherCard } from '@/components/weather/current-weather-card';
import { DailyForecastSection } from '@/components/weather/daily-forecast-section';
import { HourlyForecastStrip } from '@/components/weather/hourly-forecast-strip';
import { WeatherCharts } from '@/components/weather/weather-charts';
import {
  findMatchingFavorite,
  useAddFavorite,
  useClearHistory,
  useDeleteHistoryEntry,
  useFavorites,
  useHistory,
  useRecordHistory,
  useRemoveFavorite,
  useWeather,
} from '@/features/weather/queries';
import { cn, QUICK_PICK_LOCATIONS } from '@/lib/utils';
import { useAuth } from '@/providers/app-providers';

const DEFAULT_LOCATION = QUICK_PICK_LOCATIONS[0]!;

function getUserInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function AtmosDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { theme } = useTheme();
  const {
    user,
    units,
    isColdStarting,
    setUnitsPreference,
    setThemePreference,
    logout,
  } = useAuth();

  const [mounted, setMounted] = useState(false);
  const [forecastDays, setForecastDays] = useState<7 | 16>(7);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authDialogMode, setAuthDialogMode] = useState<'login' | 'register'>('login');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // URL-addressable active location state (deep-linkable and reload-safe)
  const activeLocation = useMemo<Location>(() => {
    const lat = Number(searchParams.get('lat'));
    const lon = Number(searchParams.get('lon'));
    const name = searchParams.get('name');
    if (
      searchParams.has('lat') &&
      searchParams.has('lon') &&
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180
    ) {
      return {
        externalId: searchParams.get('ext') ?? `coords:${lat.toFixed(4)},${lon.toFixed(4)}`,
        name: name || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
        admin1: searchParams.get('admin1'),
        country: searchParams.get('country') ?? '',
        countryCode: (searchParams.get('cc') ?? 'XX').slice(0, 2).toUpperCase(),
        latitude: lat,
        longitude: lon,
        timezone: searchParams.get('tz') ?? 'auto',
      };
    }
    return DEFAULT_LOCATION;
  }, [searchParams]);

  const weatherQuery = useWeather({
    latitude: activeLocation.latitude,
    longitude: activeLocation.longitude,
    units,
    forecastDays,
    timezone: activeLocation.timezone || 'auto',
  });

  const favoritesQuery = useFavorites(Boolean(user));
  const historyQuery = useHistory(Boolean(user));
  const addFavorite = useAddFavorite();
  const removeFavorite = useRemoveFavorite();
  const recordHistory = useRecordHistory();
  const deleteHistory = useDeleteHistoryEntry();
  const clearHistory = useClearHistory();

  const matchingFavorite = findMatchingFavorite(favoritesQuery.data, activeLocation);

  const navigateToLocation = (location: Location, shouldRecordHistory = true) => {
    setFeedbackError(null);
    const params = new URLSearchParams({
      lat: String(location.latitude),
      lon: String(location.longitude),
      name: location.name,
      country: location.country,
      cc: location.countryCode,
      tz: location.timezone,
      ext: location.externalId,
    });
    if (location.admin1) params.set('admin1', location.admin1);
    router.push(`/?${params.toString()}`, { scroll: false });

    if (user && shouldRecordHistory) {
      recordHistory.mutate(location);
    }
  };

  const handleToggleFavorite = async () => {
    if (!user) {
      setAuthDialogMode('login');
      setAuthDialogOpen(true);
      return;
    }
    setFeedbackError(null);
    try {
      if (matchingFavorite) {
        await removeFavorite.mutateAsync(matchingFavorite.id);
      } else {
        await addFavorite.mutateAsync({
          ...activeLocation,
          timezone:
            activeLocation.timezone === 'auto'
              ? (weatherQuery.data?.location.timezone ?? 'UTC')
              : activeLocation.timezone,
          country: activeLocation.country || 'Unknown',
          countryCode: /^[A-Z]{2}$/.test(activeLocation.countryCode)
            ? activeLocation.countryCode
            : 'US',
        });
      }
    } catch (error) {
      setFeedbackError(error instanceof Error ? error.message : 'Could not update favorite.');
    }
  };

  const currentTheme = (mounted ? theme : 'system') as ThemePreference;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Top Application Bar */}
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => navigateToLocation(DEFAULT_LOCATION, false)}
            className="flex cursor-pointer items-center gap-2.5 rounded-lg text-left transition-opacity hover:opacity-90"
          >
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
              <CloudSun className="size-4.5" />
            </span>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-foreground">Atmos</span>
              <Badge
                variant="secondary"
                className="hidden text-[10px] font-medium uppercase tracking-wider sm:inline-flex"
              >
                Weather
              </Badge>
            </div>
          </button>

          <div className="order-3 w-full md:order-2 md:flex md:w-auto md:flex-1 md:justify-center md:px-4">
            <LocationSearch
              onSelectLocation={(loc) => navigateToLocation(loc, true)}
              history={historyQuery.data?.data ?? []}
              isAuthenticated={Boolean(user)}
              onDeleteHistoryEntry={(id) => deleteHistory.mutate(id)}
              onClearHistory={() => clearHistory.mutate()}
            />
          </div>

          <div className="order-2 flex items-center gap-2 md:order-3">
            {/* Measurement units segmented toggle */}
            <div
              role="group"
              aria-label="Measurement units"
              className="inline-flex h-9 items-center rounded-lg border bg-muted/60 p-[3px]"
            >
              {(['metric', 'imperial'] as const).map((u) => (
                <Button
                  key={u}
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-pressed={units === u}
                  onClick={() => void setUnitsPreference(u)}
                  className={cn(
                    'h-7 rounded-md px-2.5 text-xs font-semibold',
                    units === u
                      ? 'bg-background text-foreground shadow-xs hover:bg-background'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {u === 'metric' ? '°C' : '°F'}
                </Button>
              ))}
            </div>

            {/* Theme switcher */}
            <div
              role="group"
              aria-label="Color theme"
              className="inline-flex h-9 items-center rounded-lg border bg-muted/60 p-[3px]"
            >
              {(
                [
                  { key: 'light', icon: Sun, label: 'Light theme' },
                  { key: 'dark', icon: Moon, label: 'Dark theme' },
                  { key: 'system', icon: Monitor, label: 'System theme' },
                ] as const
              ).map(({ key, icon: Icon, label }) => (
                <Tooltip key={key}>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={label}
                      aria-pressed={currentTheme === key}
                      onClick={() => void setThemePreference(key)}
                      className={cn(
                        'size-7 rounded-md',
                        currentTheme === key
                          ? 'bg-background text-primary shadow-xs hover:bg-background hover:text-primary'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <Icon className="size-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{label}</TooltipContent>
                </Tooltip>
              ))}
            </div>

            <Separator orientation="vertical" className="hidden h-5 sm:block" />

            {/* Auth controls */}
            {user ? (
              <div className="flex items-center gap-2 rounded-lg border bg-card px-2 py-1 shadow-xs">
                <Avatar className="size-6">
                  <AvatarFallback className="bg-primary/15 text-[11px] font-semibold text-primary">
                    {getUserInitials(user.name)}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden max-w-[110px] truncate text-xs font-medium text-foreground sm:inline">
                  {user.name}
                </span>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => void logout()}
                      aria-label="Sign out"
                      className="size-7 text-muted-foreground hover:text-destructive"
                    >
                      <LogOut className="size-3.5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Sign out</TooltipContent>
                </Tooltip>
              </div>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setAuthDialogMode('login');
                  setAuthDialogOpen(true);
                }}
                className="h-9"
              >
                <LogIn className="size-3.5" />
                Sign in
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Render Free cold-start indicator */}
        {isColdStarting && (
          <Alert variant="info" role="status">
            <Loader2 className="size-4 animate-spin" />
            <AlertTitle>Waking up the weather service</AlertTitle>
            <AlertDescription>
              Free-tier API cold start in progress. Your forecast will appear shortly.
            </AlertDescription>
          </Alert>
        )}

        {feedbackError && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" />
            <AlertTitle>Action failed</AlertTitle>
            <AlertDescription>{feedbackError}</AlertDescription>
          </Alert>
        )}

        {/* Saved Favorites & Quick-Pick Bar */}
        <section
          aria-label="Saved and popular locations"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card/70 px-4 py-2.5 shadow-xs"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {user && favoritesQuery.data && favoritesQuery.data.length > 0 && (
              <>
                <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <Star className="size-3.5 fill-current" />
                  Favorites
                </span>
                {favoritesQuery.data.map((fav) => {
                  const isActive = fav.location.name === activeLocation.name;
                  return (
                    <Button
                      key={fav.id}
                      type="button"
                      variant={isActive ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => navigateToLocation(fav.location, false)}
                      className="h-7 rounded-full px-3 text-xs"
                    >
                      {fav.location.name}
                    </Button>
                  );
                })}
                <Separator orientation="vertical" className="mx-1.5 h-4" />
              </>
            )}

            <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <Compass className="size-3.5" />
              Explore
            </span>
            {QUICK_PICK_LOCATIONS.map((city) => {
              const isActive = city.name === activeLocation.name;
              return (
                <Button
                  key={city.externalId}
                  type="button"
                  variant={isActive ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => navigateToLocation(city, false)}
                  className={cn(
                    'h-7 rounded-full px-3 text-xs',
                    isActive && 'border border-primary/30 bg-primary/10 text-primary hover:bg-primary/15',
                  )}
                >
                  {city.name}
                </Button>
              );
            })}
          </div>

          <span className="hidden font-mono text-[11px] tabular-nums text-muted-foreground lg:inline">
            {activeLocation.latitude.toFixed(2)}°, {activeLocation.longitude.toFixed(2)}°
          </span>
        </section>

        {/* Loading skeleton */}
        {weatherQuery.isLoading && (
          <div className="space-y-6" aria-busy="true" aria-label="Loading weather forecast">
            <Card className="p-6 sm:p-8">
              <div className="flex flex-col justify-between gap-6 md:flex-row">
                <div className="space-y-3">
                  <Skeleton className="h-9 w-48" />
                  <Skeleton className="h-4 w-72" />
                  <div className="flex gap-2">
                    <Skeleton className="h-6 w-28" />
                    <Skeleton className="h-6 w-24" />
                  </div>
                </div>
                <Skeleton className="h-24 w-56 rounded-xl" />
              </div>
              <Separator className="my-6" />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-lg" />
                ))}
              </div>
            </Card>
            <Skeleton className="h-48 w-full rounded-xl" />
            <div className="grid gap-6 lg:grid-cols-12">
              <Skeleton className="h-96 rounded-xl lg:col-span-7" />
              <Skeleton className="h-96 rounded-xl lg:col-span-5" />
            </div>
          </div>
        )}

        {/* Error state */}
        {weatherQuery.isError && (
          <Card role="alert" className="border-destructive/40">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertTriangle className="size-6" />
              </div>
              <h2 className="mt-4 text-lg font-semibold tracking-tight">
                Unable to load weather forecast
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
                {weatherQuery.error.message}
              </p>
              <Button
                type="button"
                onClick={() => void weatherQuery.refetch()}
                className="mt-6"
              >
                <RefreshCw className="size-4" />
                Try again
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Weather Dashboard */}
        {weatherQuery.data && (
          <div className="space-y-6">
            <CurrentWeatherCard
              location={activeLocation}
              weather={weatherQuery.data}
              isFavorite={Boolean(matchingFavorite)}
              isFavoriteBusy={addFavorite.isPending || removeFavorite.isPending}
              isAuthenticated={Boolean(user)}
              onToggleFavorite={() => void handleToggleFavorite()}
            />

            <HourlyForecastStrip
              hourly={weatherQuery.data.hourly}
              observedAt={weatherQuery.data.current.observedAt}
              units={weatherQuery.data.units}
            />

            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-7">
                <WeatherCharts
                  hourly={weatherQuery.data.hourly}
                  observedAt={weatherQuery.data.current.observedAt}
                  units={weatherQuery.data.units}
                />
              </div>
              <div className="lg:col-span-5">
                <DailyForecastSection
                  daily={weatherQuery.data.daily}
                  units={weatherQuery.data.units}
                  forecastDays={forecastDays}
                  onChangeForecastDays={setForecastDays}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Subtle App Footer */}
      <footer className="mt-8 border-t bg-card/40">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-muted-foreground sm:px-6">
          <span>Atmos Weather Intelligence · Data by Open-Meteo</span>
          <span>Real-time, 24-hour &amp; 16-day forecasts</span>
        </div>
      </footer>

      <AuthDialog
        open={authDialogOpen}
        initialMode={authDialogMode}
        onClose={() => setAuthDialogOpen(false)}
      />
    </div>
  );
}
