import { Suspense } from 'react';
import { AtmosDashboard } from '@/components/atmos-dashboard';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
          <div className="h-64 animate-pulse rounded-3xl bg-slate-200/70 dark:bg-slate-800/70" />
          <div className="h-44 animate-pulse rounded-3xl bg-slate-200/70 dark:bg-slate-800/70" />
        </div>
      }
    >
      <AtmosDashboard />
    </Suspense>
  );
}
