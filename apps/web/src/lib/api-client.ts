import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  ProblemDetailFieldError,
  ProblemDetails,
  RefreshTokenData,
} from '@atmos/shared';
import { clearAccessToken, getAccessToken, setAccessToken } from './auth-store';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly detail: string;
  readonly errors?: ProblemDetailFieldError[];
  readonly requestId?: string;
  readonly retryAfterSeconds?: number;

  constructor(options: {
    status: number;
    code: string;
    detail: string;
    errors?: ProblemDetailFieldError[];
    requestId?: string;
    retryAfterSeconds?: number;
  }) {
    super(options.detail);
    this.name = 'ApiError';
    this.status = options.status;
    this.code = options.code;
    this.detail = options.detail;
    this.errors = options.errors;
    this.requestId = options.requestId;
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

type SlowListener = (isSlow: boolean) => void;
const slowListeners = new Set<SlowListener>();
let activeSlowRequests = 0;

export function subscribeSlowRequests(listener: SlowListener): () => void {
  slowListeners.add(listener);
  return () => {
    slowListeners.delete(listener);
  };
}

function notifySlowListeners(): void {
  const isSlow = activeSlowRequests > 0;
  for (const listener of slowListeners) {
    listener(isSlow);
  }
}

// Single-flight mutex so parallel 401 retries trigger exactly one /auth/refresh request
let refreshInFlight: Promise<string | null> | null = null;

export async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const response = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        clearAccessToken();
        return null;
      }

      const json = (await response.json()) as ApiSuccessResponse<RefreshTokenData>;
      setAccessToken(json.data.accessToken);
      return json.data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: 'none' | 'optional' | 'required';
  includeCredentials?: boolean;
  signal?: AbortSignal;
}

async function parseError(response: Response): Promise<ApiError> {
  const retryAfterHeader = response.headers.get('retry-after');
  const retryAfterSeconds = retryAfterHeader ? Number(retryAfterHeader) : undefined;

  try {
    const body = (await response.json()) as Partial<ProblemDetails>;
    return new ApiError({
      status: body.status ?? response.status,
      code: body.code ?? 'INTERNAL_ERROR',
      detail: body.detail ?? response.statusText ?? 'Request failed.',
      errors: body.errors,
      requestId: body.requestId,
      retryAfterSeconds: Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
    });
  } catch {
    return new ApiError({
      status: response.status,
      code: response.status === 504 ? 'PROVIDER_TIMEOUT' : 'INTERNAL_ERROR',
      detail: response.statusText || 'Unable to reach Atmos API.',
      retryAfterSeconds: Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
    });
  }
}

async function rawFetchWithColdStartGuard(
  url: string,
  init: RequestInit,
  allowColdStartRetry: boolean,
): Promise<Response> {
  let markedSlow = false;
  const slowTimer = setTimeout(() => {
    markedSlow = true;
    activeSlowRequests += 1;
    notifySlowListeners();
  }, 3000);

  try {
    const res = await fetch(url, init);
    if (allowColdStartRetry && (res.status === 502 || res.status === 504)) {
      // Single automatic retry when Render Free wakes from spin-down
      return await fetch(url, init);
    }
    return res;
  } finally {
    clearTimeout(slowTimer);
    if (markedSlow) {
      activeSlowRequests = Math.max(0, activeSlowRequests - 1);
      notifySlowListeners();
    }
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = options.method ?? 'GET';
  const authMode = options.auth ?? 'optional';

  const buildHeaders = (token: string | null): HeadersInit => {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (authMode !== 'none' && token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const execute = (token: string | null) =>
    rawFetchWithColdStartGuard(
      `/api/v1${path}`,
      {
        method,
        headers: buildHeaders(token),
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        credentials: options.includeCredentials ? 'include' : 'same-origin',
        signal: options.signal,
      },
      method === 'GET',
    );

  let response = await execute(getAccessToken());

  // Attempt single-flight refresh on 401 for authenticated calls
  if (response.status === 401 && authMode !== 'none' && !path.startsWith('/auth/')) {
    const nextToken = await refreshAccessTokenSingleFlight();
    if (nextToken) {
      response = await execute(nextToken);
    }
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (!response.ok) {
    throw await parseError(response);
  }

  return (await response.json()) as T;
}

export async function apiGetData<T>(path: string, options?: Omit<RequestOptions, 'method'>): Promise<T> {
  const res = await apiRequest<ApiSuccessResponse<T>>(path, { ...options, method: 'GET' });
  return res.data;
}

export async function apiGetPaginated<T>(
  path: string,
  options?: Omit<RequestOptions, 'method'>,
): Promise<ApiPaginatedResponse<T>> {
  return apiRequest<ApiPaginatedResponse<T>>(path, { ...options, method: 'GET' });
}
