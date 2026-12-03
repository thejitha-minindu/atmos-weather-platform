import { SetMetadata } from '@nestjs/common';

export type RateLimitTierType = 'default' | 'auth' | 'skip';

export const RATE_LIMIT_TIER_KEY = 'atmos_rate_limit_tier';

export const RateLimitTier = (tier: RateLimitTierType) => SetMetadata(RATE_LIMIT_TIER_KEY, tier);
