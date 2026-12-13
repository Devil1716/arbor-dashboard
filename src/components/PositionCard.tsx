import { lazy, Suspense } from 'react';
import { useRobotStore } from '@/store/useRobotStore';

const MapPanel = lazy(() => import('@/components/MapPanel'));

function GridField() {
  return (
    <div
      className="absolute inset-0"
      style={{
        backgroundColor: '#090a0d',
        backgroundImage:
          'radial-gradient(circle at center, rgba(16,185,129,0.08), transparent 62%), linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)',
        backgroundSize: 'auto, 24px 24px, 24px 24px',
      }}
    />
  );
}

function Marker({ yaw }: { yaw: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-[500] flex items-center justify-center">
      <div className="relative h-16 w-16">
        <div
          className="absolute left-1/2 top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#10b981]/40"
          style={{ transform: `translate(-50%, -50%) rotate(${yaw}deg)` }}
        >
          <span className="absolute left-1/2 top-0 h-2.5 w-px -translate-x-1/2 bg-[#10b981]" />
        </div>
        <span className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#10b981]" />
      </div>
    </div>
  );
}

export function PositionCard() {
  const lat = useRobotStore((state) => state.robotLocation?.lat ?? null);
  const lng = useRobotStore((state) => state.robotLocation?.lng ?? null);
  const yaw = useRobotStore((state) => state.imu.yaw);
  const hasFix = lat != null && lng != null;

  return (
    <section className="panel overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between px-3 py-2.5">
        <h2 className="micro">Position</h2>
        <span className="num rounded-full border border-white/10 bg-[#090a0d] px-2 py-0.5 text-[10px] text-zinc-300">
          {hasFix ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'No GPS fix'}
        </span>
      </div>
      <div className="relative h-48" style={{ contentVisibility: 'auto' }}>
        <GridField />
        {hasFix ? (
          <Suspense fallback={null}>
            <div className="absolute inset-0">
              <MapPanel />
            </div>
          </Suspense>
        ) : null}
        <Marker yaw={hasFix ? yaw : 0} />
      </div>
    </section>
  );
}
