'use client';

import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ThemeProvider as NextThemesProvider, useTheme } from 'next-themes';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  ApiSuccessResponse,
  AuthSessionData,
  Preferences,
  ThemePreference,
  UnitsSystem,
  UserProfile,
} from '@atmos/shared';
import {
  apiGetData,
  apiRequest,
  ApiError,
  refreshAccessTokenSingleFlight,
  subscribeSlowRequests,
} from '@/lib/api-client';
import { clearAccessToken, setAccessToken } from '@/lib/auth-store';
import { TooltipProvider } from '@/components/ui/tooltip';

interface AuthContextValue {
  user: UserProfile | null;
  isAuthReady: boolean;
  units: UnitsSystem;
  isColdStarting: boolean;
  setUnitsPreference: (next: UnitsSystem) => Promise<void>;
  setThemePreference: (next: ThemePreference) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const GUEST_UNITS_KEY = 'atmos_guest_units';

function AuthStateProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { setTheme } = useTheme();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [units, setUnits] = useState<UnitsSystem>('metric');
  const [isColdStarting, setIsColdStarting] = useState(false);

  useEffect(() => {
    return subscribeSlowRequests(setIsColdStarting);
  }, []);

  // Load guest unit preference from localStorage (never tokens!)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(GUEST_UNITS_KEY);
      if (saved === 'metric' || saved === 'imperial') {
        setUnits(saved);
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const hydrateAuthenticatedUser = useCallback(async () => {
    const [profile, prefs] = await Promise.all([
      apiGetData<UserProfile>('/users/me', { auth: 'required' }),
      apiGetData<Preferences>('/preferences', { auth: 'required' }),
    ]);
    setUser(profile);
    setUnits(prefs.units);
    setTheme(prefs.theme);
  }, [setTheme]);

  // Silent boot session rehydration using HttpOnly refresh cookie
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await refreshAccessTokenSingleFlight();
        if (token && active) {
          await hydrateAuthenticatedUser();
        }
      } catch {
        clearAccessToken();
      } finally {
        if (active) setIsAuthReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [hydrateAuthenticatedUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<ApiSuccessResponse<AuthSessionData>>('/auth/login', {
        method: 'POST',
        auth: 'none',
        includeCredentials: true,
        body: { email, password },
      });
      setAccessToken(res.data.accessToken);
      setUser(res.data.user);
      const prefs = await apiGetData<Preferences>('/preferences', { auth: 'required' });
      setUnits(prefs.units);
      setTheme(prefs.theme);
      await queryClient.invalidateQueries({ queryKey: ['favorites'] });
      await queryClient.invalidateQueries({ queryKey: ['history'] });
    },
    [queryClient, setTheme],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await apiRequest<ApiSuccessResponse<AuthSessionData>>('/auth/register', {
        method: 'POST',
        auth: 'none',
        includeCredentials: true,
        body: { name, email, password },
      });
      setAccessToken(res.data.accessToken);
      setUser(res.data.user);
      await queryClient.invalidateQueries({ queryKey: ['favorites'] });
      await queryClient.invalidateQueries({ queryKey: ['history'] });
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        auth: 'none',
        includeCredentials: true,
      });
    } finally {
      clearAccessToken();
      setUser(null);
      queryClient.removeQueries({ queryKey: ['favorites'] });
      queryClient.removeQueries({ queryKey: ['history'] });
    }
  }, [queryClient]);

  const setUnitsPreference = useCallback(
    async (next: UnitsSystem) => {
      setUnits(next);
      try {
        window.localStorage.setItem(GUEST_UNITS_KEY, next);
      } catch {
        // Ignore storage errors
      }
      if (user) {
        await apiRequest<ApiSuccessResponse<Preferences>>('/preferences', {
          method: 'PATCH',
          auth: 'required',
          body: { units: next },
        });
      }
    },
    [user],
  );

  const setThemePreference = useCallback(
    async (next: ThemePreference) => {
      setTheme(next);
      if (user) {
        await apiRequest<ApiSuccessResponse<Preferences>>('/preferences', {
          method: 'PATCH',
          auth: 'required',
          body: { theme: next },
        });
      }
    },
    [setTheme, user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthReady,
      units,
      isColdStarting,
      setUnitsPreference,
      setThemePreference,
      login,
      register,
      logout,
    }),
    [
      user,
      isAuthReady,
      units,
      isColdStarting,
      setUnitsPreference,
      setThemePreference,
      login,
      register,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AppProviders');
  }
  return ctx;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            refetchOnWindowFocus: false,
            retry: (failureCount, error) => {
              if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
                return false;
              }
              return failureCount < 1;
            },
          },
        },
      }),
  );

  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={150}>
          <AuthStateProvider>{children}</AuthStateProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </NextThemesProvider>
  );
}
