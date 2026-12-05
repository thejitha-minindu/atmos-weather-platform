import { Suspense } from 'react';
import { AtmosDashboard } from '@/components/atmos-dashboard';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
          <div className="h-56 animate-pulse rounded-xl bg-muted" />
          <div className="h-44 animate-pulse rounded-xl bg-muted" />
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="h-80 animate-pulse rounded-xl bg-muted lg:col-span-7" />
            <div className="h-80 animate-pulse rounded-xl bg-muted lg:col-span-5" />
          </div>
        </div>
      }
    >
      <AtmosDashboard />
    </Suspense>
  );
}
