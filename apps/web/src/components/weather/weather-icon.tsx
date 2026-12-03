'use client';

import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';
import type { WeatherConditionKey } from '@atmos/shared';
import { cn } from '@/lib/utils';

interface WeatherIconProps {
  conditionKey: WeatherConditionKey;
  isDay?: boolean;
  className?: string;
}

export function WeatherIcon({ conditionKey, isDay = true, className }: WeatherIconProps) {
  const base = cn('shrink-0', className);

  switch (conditionKey) {
    case 'clear':
    case 'mainly-clear':
      return isDay ? (
        <Sun className={cn(base, 'text-amber-500 dark:text-amber-400')} aria-hidden="true" />
      ) : (
        <Moon className={cn(base, 'text-indigo-400 dark:text-indigo-300')} aria-hidden="true" />
      );
    case 'partly-cloudy':
      return isDay ? (
        <CloudSun className={cn(base, 'text-amber-500 dark:text-amber-300')} aria-hidden="true" />
      ) : (
        <CloudMoon className={cn(base, 'text-indigo-300')} aria-hidden="true" />
      );
    case 'overcast':
      return <Cloud className={cn(base, 'text-slate-500 dark:text-slate-400')} aria-hidden="true" />;
    case 'fog':
      return <CloudFog className={cn(base, 'text-slate-400 dark:text-slate-300')} aria-hidden="true" />;
    case 'drizzle':
    case 'freezing-drizzle':
      return <CloudDrizzle className={cn(base, 'text-sky-500 dark:text-sky-400')} aria-hidden="true" />;
    case 'rain':
    case 'freezing-rain':
    case 'rain-showers':
      return <CloudRain className={cn(base, 'text-blue-500 dark:text-blue-400')} aria-hidden="true" />;
    case 'snow':
    case 'snow-showers':
      return <CloudSnow className={cn(base, 'text-cyan-400 dark:text-cyan-300')} aria-hidden="true" />;
    case 'thunderstorm':
    case 'thunderstorm-hail':
      return (
        <CloudLightning className={cn(base, 'text-violet-500 dark:text-violet-400')} aria-hidden="true" />
      );
    default:
      return <Cloud className={cn(base, 'text-slate-400')} aria-hidden="true" />;
  }
}
