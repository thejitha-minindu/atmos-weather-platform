'use client';

import {
  AlertTriangle,
  CloudSun,
  Loader2,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  RefreshCw,
  Star,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useMemo, useState } from 'react';
import type { Location, ThemePreference } from '@atmos/shared';
import { LocationSearch } from '@/components/search/location-search';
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
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => navigateToLocation(DEFAULT_LOCATION, false)}
            className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 dark:text-white"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-600 text-white shadow-xs">
              <CloudSun className="h-5 w-5" />
            </span>
            Atmos
          </button>

          <div className="order-3 w-full md:order-2 md:w-auto md:flex-1 md:px-4">
            <LocationSearch
              onSelectLocation={(loc) => navigateToLocation(loc, true)}
              history={historyQuery.data?.data ?? []}
              isAuthenticated={Boolean(user)}
              onDeleteHistoryEntry={(id) => deleteHistory.mutate(id)}
              onClearHistory={() => clearHistory.mutate()}
            />
          </div>

          <div className="order-2 flex items-center gap-2 md:order-3">
            {/* Units toggle */}
            <div
              role="group"
              aria-label="Measurement units"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900"
            >
              {(['metric', 'imperial'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={units === u}
                  onClick={() => void setUnitsPreference(u)}
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                    units === u
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
                  )}
                >
                  {u === 'metric' ? '°C' : '°F'}
                </button>
              ))}
            </div>

            {/* Theme switcher */}
            <div
              role="group"
              aria-label="Color theme"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900"
            >
              {(
                [
                  { key: 'light', icon: Sun, label: 'Light theme' },
                  { key: 'dark', icon: Moon, label: 'Dark theme' },
                  { key: 'system', icon: Monitor, label: 'System theme' },
                ] as const
              ).map(({ key, icon: Icon, label }) => (
                <button
                  key={key}
                  type="button"
                  aria-label={label}
                  aria-pressed={currentTheme === key}
                  onClick={() => void setThemePreference(key)}
                  className={cn(
                    'rounded-lg p-1.5 transition-colors',
                    currentTheme === key
                      ? 'bg-white text-sky-600 shadow-xs dark:bg-slate-700 dark:text-sky-400'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              ))}
            </div>

            {/* Auth controls */}
            {user ? (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 dark:border-slate-700 dark:bg-slate-900">
                <UserIcon className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                <span className="hidden max-w-[110px] truncate text-xs font-medium sm:inline">
                  {user.name}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  aria-label="Sign out"
                  title="Sign out"
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/70 hover:text-rose-600 dark:hover:bg-slate-800 dark:hover:text-rose-400"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthDialogMode('login');
                  setAuthDialogOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-sky-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Render Free cold-start indicator */}
        {isColdStarting && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-200"
          >
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            Waking up the weather API service (free-tier cold start). Your forecast will appear
            shortly...
          </div>
        )}

        {feedbackError && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {feedbackError}
          </div>
        )}

        {/* Quick Picks & Saved Favorites Bar */}
        <section aria-label="Saved and popular locations" className="flex flex-wrap items-center gap-2">
          {user && favoritesQuery.data && favoritesQuery.data.length > 0 && (
            <>
              <span className="flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                <Star className="h-3.5 w-3.5 fill-current" />
                Favorites
              </span>
              {favoritesQuery.data.map((fav) => (
                <button
                  key={fav.id}
                  type="button"
                  onClick={() => navigateToLocation(fav.location, false)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                    fav.location.name === activeLocation.name
                      ? 'border-sky-500 bg-sky-50 text-sky-700 dark:border-sky-500/60 dark:bg-sky-950/60 dark:text-sky-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300',
                  )}
                >
                  {fav.location.name}
                </button>
              ))}
              <span className="mx-1 h-4 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
            </>
          )}

          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Explore:</span>
          {QUICK_PICK_LOCATIONS.map((city) => (
            <button
              key={city.externalId}
              type="button"
              onClick={() => navigateToLocation(city, false)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                city.name === activeLocation.name
                  ? 'border-sky-500 bg-sky-50 text-sky-700 dark:border-sky-500/60 dark:bg-sky-950/60 dark:text-sky-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400',
              )}
            >
              {city.name}
            </button>
          ))}
        </section>

        {/* Loading skeleton */}
        {weatherQuery.isLoading && (
          <div className="space-y-6" aria-busy="true" aria-label="Loading weather forecast">
            <div className="h-64 animate-pulse rounded-3xl bg-slate-200/70 dark:bg-slate-800/70" />
            <div className="h-44 animate-pulse rounded-3xl bg-slate-200/70 dark:bg-slate-800/70" />
            <div className="h-72 animate-pulse rounded-3xl bg-slate-200/70 dark:bg-slate-800/70" />
          </div>
        )}

        {/* Error state */}
        {weatherQuery.isError && (
          <div
            role="alert"
            className="flex flex-col items-center justify-center rounded-3xl border border-rose-200 bg-white p-10 text-center dark:border-rose-900/50 dark:bg-slate-900"
          >
            <AlertTriangle className="h-10 w-10 text-rose-500" />
            <h2 className="mt-3 text-lg font-semibold">Unable to load weather forecast</h2>
            <p className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
              {weatherQuery.error.message}
            </p>
            <button
              type="button"
              onClick={() => void weatherQuery.refetch()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
            >
              <RefreshCw className="h-4 w-4" />
              Try again
            </button>
          </div>
        )}

        {/* Weather Dashboard */}
        {weatherQuery.data && (
          <>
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

            <WeatherCharts
              hourly={weatherQuery.data.hourly}
              observedAt={weatherQuery.data.current.observedAt}
              units={weatherQuery.data.units}
            />

            <DailyForecastSection
              daily={weatherQuery.data.daily}
              units={weatherQuery.data.units}
              forecastDays={forecastDays}
              onChangeForecastDays={setForecastDays}
            />
          </>
        )}
      </main>

      <AuthDialog
        open={authDialogOpen}
        initialMode={authDialogMode}
        onClose={() => setAuthDialogOpen(false)}
      />
    </div>
  );
}
