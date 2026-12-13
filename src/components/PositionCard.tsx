import { useRobotStore } from '@/store/useRobotStore';

export function PositionCard() {
  const lat = useRobotStore((state) => state.robotLocation?.lat ?? null);
  const lng = useRobotStore((state) => state.robotLocation?.lng ?? null);
  const yaw = useRobotStore((state) => state.imu.yaw);
  const hasFix = lat != null && lng != null;

  return (
    <section className="overflow-hidden rounded-[20px] border border-white/[0.06] bg-[#1C1C1E]">
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="micro">Position</h2>
        <span className="num text-[12px] text-white">
          {hasFix ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'No GPS fix'}
        </span>
      </div>
      <div className="relative h-48 bg-[#111113]">
        <svg viewBox="0 0 200 160" className="h-full w-full" aria-hidden>
          {[36, 58, 80].map((radius) => (
            <ellipse key={radius} cx="100" cy="80" rx={radius} ry={radius * 0.72} fill="none" stroke="rgba(255,255,255,0.08)" />
          ))}
          <line x1="100" y1="8" x2="100" y2="152" stroke="rgba(255,255,255,0.08)" />
          <line x1="12" y1="80" x2="188" y2="80" stroke="rgba(255,255,255,0.08)" />
          {Array.from({ length: 8 }, (_, index) => (
            <line key={index} x1={index * 28} y1="0" x2={index * 28} y2="160" stroke="#1F1F24" />
          ))}
        </svg>
        <div
          className="pointer-events-none absolute left-1/2 top-1/2"
          style={{ transform: `translate(-50%, -50%) rotate(${hasFix ? yaw : 0}deg)` }}
        >
          <span className="absolute left-1/2 top-0 h-4 w-2 -translate-x-1/2 rounded-sm bg-[#0A84FF]/70" />
          <span className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0A84FF]/25" />
          <span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#0A84FF]" />
        </div>
      </div>
    </section>
  );
}
