'use client';

import { Clock, Loader2, LocateFixed, MapPin, Search, Trash2, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { HistoryEntry, Location } from '@atmos/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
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
    <div ref={containerRef} className="relative w-full max-w-lg">
      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 size-4 text-muted-foreground" />
        <Input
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
          className="h-9 bg-background pr-18 pl-9"
        />

        <div className="absolute right-1 flex items-center gap-0.5">
          {inputValue && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setInputValue('');
                setDebouncedQuery('');
              }}
              aria-label="Clear search"
              className="size-7 text-muted-foreground hover:text-foreground"
            >
              <X className="size-3.5" />
            </Button>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={handleGeolocate}
                disabled={geoLoading}
                aria-label="Use current device location"
                className="size-7 text-muted-foreground hover:text-primary"
              >
                {geoLoading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="size-3.5" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent>Use current location</TooltipContent>
          </Tooltip>
        </div>
      </div>

      {geoError && <p className="mt-1 text-xs text-destructive">{geoError}</p>}

      {open && (debouncedQuery.length >= 2 || showingHistory) && (
        <div
          id={listboxId}
          role="listbox"
          className="absolute right-0 left-0 z-40 mt-2 overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95 duration-150"
        >
          {debouncedQuery.length >= 2 ? (
            <div className="p-1">
              {searchQuery.isLoading && (
                <div className="flex items-center gap-2 px-3 py-2.5 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" />
                  Searching locations...
                </div>
              )}

              {searchQuery.isError && (
                <div className="px-3 py-2.5 text-sm text-destructive">
                  {searchQuery.error.message}
                </div>
              )}

              {!searchQuery.isLoading && !searchQuery.isError && results.length === 0 && (
                <div className="px-3 py-2.5 text-sm text-muted-foreground">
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
                    'flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors',
                    activeIndex === idx
                      ? 'bg-accent text-accent-foreground'
                      : 'hover:bg-accent/70 hover:text-accent-foreground',
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <MapPin className="size-4 shrink-0 text-primary" />
                    <span className="truncate">
                      <span className="font-medium text-foreground">{loc.name}</span>
                      <span className="ml-1.5 text-xs text-muted-foreground">
                        {[loc.admin1, loc.country].filter(Boolean).join(', ')}
                      </span>
                    </span>
                  </span>
                  <Badge variant="secondary" className="ml-2 text-[11px] font-medium">
                    {loc.countryCode}
                  </Badge>
                </button>
              ))}
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-xs font-medium text-muted-foreground">Recent searches</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClearHistory}
                  className="h-6 px-2 text-xs text-destructive hover:text-destructive"
                >
                  Clear all
                </Button>
              </div>
              <Separator />
              <div className="p-1">
                {history.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className={cn(
                      'flex items-center justify-between rounded-lg px-3 py-1.5 text-sm transition-colors',
                      activeIndex === idx ? 'bg-accent' : 'hover:bg-accent/70',
                    )}
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={activeIndex === idx}
                      onClick={() => handleSelect(entry.location)}
                      className="flex flex-1 cursor-pointer items-center gap-2.5 text-left min-w-0"
                    >
                      <Clock className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate font-medium text-foreground">
                        {entry.location.name}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {entry.location.country}
                      </span>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove ${entry.location.name} from history`}
                      onClick={() => onDeleteHistoryEntry(entry.id)}
                      className="size-7 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
