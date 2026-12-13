import { lazy, Suspense } from 'react';
import { useRobotStore } from '@/store/useRobotStore';

const MapPanel = lazy(() => import('@/components/MapPanel'));

export function PositionCard() {
  const lat = useRobotStore((state) => state.robotLocation?.lat ?? null);
  const lng = useRobotStore((state) => state.robotLocation?.lng ?? null);
  const hasFix = lat != null && lng != null;

  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-card">
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="text-sm text-muted-foreground">Position</h2>
        <span className="num text-xs text-muted-foreground">
          {hasFix ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'No fix'}
        </span>
      </div>
      <div className="h-52 bg-[#101113]" style={{ contentVisibility: 'auto' }}>
        {hasFix ? (
          <Suspense fallback={<div className="flex h-full items-center justify-center text-sm text-muted-foreground">Loading map</div>}>
            <MapPanel />
          </Suspense>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">Waiting for a satellite fix</div>
        )}
      </div>
    </section>
  );
}
