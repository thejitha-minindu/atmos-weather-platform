'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  normalizeCoordinate,
  type ApiSuccessResponse,
  type Favorite,
  type HistoryEntry,
  type Location,
  type UnitsSystem,
  type WeatherData,
} from '@atmos/shared';
import { apiGetData, apiGetPaginated, apiRequest } from '@/lib/api-client';

export function useLocationSearch(query: string) {
  const trimmed = query.trim();
  return useQuery({
    queryKey: ['locations', 'search', trimmed],
    queryFn: ({ signal }) =>
      apiGetData<Location[]>(
        `/locations/search?q=${encodeURIComponent(trimmed)}&limit=6&language=en`,
        { auth: 'optional', signal },
      ),
    enabled: trimmed.length >= 2,
    staleTime: 5 * 60_000,
  });
}

export function useWeather(params: {
  latitude: number;
  longitude: number;
  units: UnitsSystem;
  forecastDays: number;
  timezone?: string;
}) {
  return useQuery({
    queryKey: [
      'weather',
      params.latitude.toFixed(4),
      params.longitude.toFixed(4),
      params.units,
      params.forecastDays,
      params.timezone ?? 'auto',
    ],
    queryFn: ({ signal }) => {
      const sp = new URLSearchParams({
        latitude: String(params.latitude),
        longitude: String(params.longitude),
        units: params.units,
        forecastDays: String(params.forecastDays),
        timezone: params.timezone ?? 'auto',
      });
      return apiGetData<WeatherData>(`/weather?${sp.toString()}`, {
        auth: 'optional',
        signal,
      });
    },
    staleTime: 5 * 60_000,
  });
}

export function useFavorites(enabled: boolean) {
  return useQuery({
    queryKey: ['favorites'],
    queryFn: ({ signal }) => apiGetData<Favorite[]>('/favorites', { auth: 'required', signal }),
    enabled,
  });
}

export function useAddFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (location: Location) =>
      apiRequest<ApiSuccessResponse<Favorite>>('/favorites', {
        method: 'POST',
        auth: 'required',
        body: { location },
      }).then((r) => r.data),
    onSuccess: (created) => {
      queryClient.setQueryData<Favorite[]>(['favorites'], (prev = []) => [created, ...prev]);
    },
  });
}

export function useRemoveFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (favoriteId: string) =>
      apiRequest<void>(`/favorites/${favoriteId}`, {
        method: 'DELETE',
        auth: 'required',
      }),
    onMutate: async (favoriteId) => {
      await queryClient.cancelQueries({ queryKey: ['favorites'] });
      const previous = queryClient.getQueryData<Favorite[]>(['favorites']);
      queryClient.setQueryData<Favorite[]>(['favorites'], (prev = []) =>
        prev.filter((f) => f.id !== favoriteId),
      );
      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['favorites'], context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });
}

export function findMatchingFavorite(
  favorites: Favorite[] | undefined,
  location: Location,
): Favorite | undefined {
  if (!favorites) return undefined;
  const lat = normalizeCoordinate(location.latitude, 4);
  const lon = normalizeCoordinate(location.longitude, 4);
  return favorites.find(
    (fav) =>
      normalizeCoordinate(fav.location.latitude, 4) === lat &&
      normalizeCoordinate(fav.location.longitude, 4) === lon,
  );
}

export function useHistory(enabled: boolean) {
  return useQuery({
    queryKey: ['history'],
    queryFn: ({ signal }) =>
      apiGetPaginated<HistoryEntry>('/history?limit=10', { auth: 'required', signal }),
    enabled,
  });
}

export function useRecordHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (location: Location) =>
      apiRequest<ApiSuccessResponse<HistoryEntry>>('/history', {
        method: 'POST',
        auth: 'required',
        body: { location },
      }).then((r) => r.data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['history'] });
    },
  });
}

export function useDeleteHistoryEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (historyId: string) =>
      apiRequest<void>(`/history/${historyId}`, {
        method: 'DELETE',
        auth: 'required',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['history'] });
    },
  });
}

export function useClearHistory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest<void>('/history', {
        method: 'DELETE',
        auth: 'required',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['history'] });
    },
  });
}
