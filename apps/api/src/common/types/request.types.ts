import type { Request } from 'express';

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export interface AtmosRequest extends Request {
  requestId: string;
  user?: AuthenticatedUser;
  atmosCacheStatus?: 'HIT' | 'MISS' | 'STALE' | 'BYPASS';
  atmosProviderDurationMs?: number;
}
