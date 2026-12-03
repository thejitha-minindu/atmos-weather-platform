'use client';

import { Clock, Loader2, LocateFixed, MapPin, Search, Trash2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { HistoryEntry, Location } from '@atmos/shared';
import { useLocationSearch } from '@/features/weather/queries';
import { cn } from '@/lib/utils';

interface LocationSearchProps {
  onSelectLocation: (location: Location) => void;
  history: HistoryEntry[];
  isAuthenticated: boolean;
  onDeleteHistoryEntry: (id: string) => void;
  onClearHistory: () => void;
}

export function LocationSearch({
  onSelectLocation,
  history,
  isAuthenticated,
  onDeleteHistoryEntry,
  onClearHistory,
}: LocationSearchProps) {
  const [inputValue, setInputValue] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(inputValue.trim()), 250);
    return () => clearTimeout(timer);
  }, [inputValue]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const searchQuery = useLocationSearch(debouncedQuery);
  const results = searchQuery.data ?? [];
  const showingHistory = debouncedQuery.length < 2 && isAuthenticated && history.length > 0;
  const selectableItems: Location[] =
    debouncedQuery.length >= 2 ? results : history.map((h) => h.location);

  const handleSelect = (loc: Location) => {
    onSelectLocation(loc);
    setInputValue('');
    setDebouncedQuery('');
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleGeolocate = () => {
    if (!('geolocation' in navigator)) {
      setGeoError('Geolocation is not supported in this browser.');
      return;
    }
    setGeoLoading(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoLoading(false);
        handleSelect({
          externalId: `geo:${pos.coords.latitude.toFixed(4)},${pos.coords.longitude.toFixed(4)}`,
          name: 'Current Location',
          admin1: null,
          country: 'GPS',
          countryCode: 'XX',
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        });
      },
      () => {
        setGeoLoading(false);
        setGeoError('Could not access device location.');
      },
      { timeout: 8000 },
    );
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
        <input
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-label="Search city or location"
          placeholder="Search any city (e.g. Colombo, Tokyo, London)..."
          value={inputValue}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setInputValue(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={(e) => {
            if (!open) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((i) => Math.min(selectableItems.length - 1, i + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((i) => Math.max(0, i - 1));
            } else if (e.key === 'Enter' && activeIndex >= 0 && selectableItems[activeIndex]) {
              e.preventDefault();
              handleSelect(selectableItems[activeIndex]);
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
          className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pr-16 pl-10 text-sm text-slate-900 shadow-xs outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        />

        <div className="absolute right-2 flex items-center gap-1">
          {inputValue && (
            <button
              type="button"
              onClick={() => {
                setInputValue('');
                setDebouncedQuery('');
              }}
              aria-label="Clear search"
              className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={handleGeolocate}
            disabled={geoLoading}
            title="Use current location"
            aria-label="Use current device location"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-sky-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-sky-400"
          >
            {geoLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LocateFixed className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {geoError && <p className="mt-1 text-xs text-rose-500">{geoError}</p>}

      {open && (debouncedQuery.length >= 2 || showingHistory) && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute right-0 left-0 z-30 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900"
        >
          {debouncedQuery.length >= 2 ? (
            <>
              {searchQuery.isLoading && (
                <div className="flex items-center gap-2 px-4 py-3 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Searching locations...
                </div>
              )}

              {searchQuery.isError && (
                <div className="px-4 py-3 text-sm text-rose-600 dark:text-rose-400">
                  {searchQuery.error.message}
                </div>
              )}

              {!searchQuery.isLoading && !searchQuery.isError && results.length === 0 && (
                <div className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
                  No locations matched &ldquo;{debouncedQuery}&rdquo;.
                </div>
              )}

              {results.map((loc, idx) => (
                <button
                  key={`${loc.externalId}-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={activeIndex === idx}
                  onClick={() => handleSelect(loc)}
                  className={cn(
                    'flex w-full items-center justify-between px-4 py-2.5 text-left text-sm transition-colors',
                    activeIndex === idx
                      ? 'bg-sky-50 dark:bg-sky-950/60'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70',
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <MapPin className="h-4 w-4 shrink-0 text-sky-500" />
                    <span>
                      <span className="font-medium text-slate-900 dark:text-white">{loc.name}</span>
                      <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400">
                        {[loc.admin1, loc.country].filter(Boolean).join(', ')}
                      </span>
                    </span>
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {loc.countryCode}
                  </span>
                </button>
              ))}
            </>
          ) : (
            <div>
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 dark:border-slate-800">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Recent searches
                </span>
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="text-xs font-medium text-rose-600 hover:underline dark:text-rose-400"
                >
                  Clear all
                </button>
              </div>
              {history.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={cn(
                    'flex items-center justify-between px-4 py-2 text-sm',
                    activeIndex === idx
                      ? 'bg-sky-50 dark:bg-sky-950/60'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70',
                  )}
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={activeIndex === idx}
                    onClick={() => handleSelect(entry.location)}
                    className="flex flex-1 items-center gap-2.5 text-left"
                  >
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    <span className="font-medium text-slate-900 dark:text-white">
                      {entry.location.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {entry.location.country}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${entry.location.name} from history`}
                    onClick={() => onDeleteHistoryEntry(entry.id)}
                    className="rounded p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
