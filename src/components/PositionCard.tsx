import { useRobotStore } from '@/store/useRobotStore';

export function PositionCard() {
  const lat = useRobotStore((state) => state.robotLocation?.lat ?? null);
  const lng = useRobotStore((state) => state.robotLocation?.lng ?? null);
  const yaw = useRobotStore((state) => state.imu.yaw);
  const hasFix = lat != null && lng != null;

  return (
    <section className="overflow-hidden rounded-[22px] bg-[#141416]">
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="micro">Position</h2>
        <span className="num text-[12px] text-white">
          {hasFix ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'No GPS fix'}
        </span>
      </div>
      <div className="relative h-48 bg-[#0E0E10]">
        <svg viewBox="0 0 200 160" className="h-full w-full" aria-hidden>
          {Array.from({ length: 9 }, (_, index) => (
            <line key={`v-${index}`} x1={index * 25} y1="0" x2={index * 25} y2="160" stroke="#1F1F24" />
          ))}
          {Array.from({ length: 7 }, (_, index) => (
            <line key={`h-${index}`} x1="0" y1={index * 26} x2="200" y2={index * 26} stroke="#1F1F24" />
          ))}
        </svg>
        <div
          className="pointer-events-none absolute left-1/2 top-1/2"
          style={{ transform: `translate(-50%, -50%) rotate(${hasFix ? yaw : 0}deg)` }}
        >
          <span className="absolute left-1/2 top-0 h-3 w-1 -translate-x-1/2 rounded-full bg-white" />
          <span className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
        </div>
      </div>
    </section>
  );
}
