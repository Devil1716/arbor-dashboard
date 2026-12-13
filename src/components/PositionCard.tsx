import { useRobotStore } from '@/store/useRobotStore';

function metersBetween(
  lat: number,
  lng: number,
  otherLat: number,
  otherLng: number,
) {
  const dLat = (otherLat - lat) * 111320;
  const dLng = (otherLng - lng) * 111320 * Math.cos((lat * Math.PI) / 180);
  return { east: dLng, north: dLat };
}

export function PositionCard() {
  const lat = useRobotStore((state) => state.robotLocation?.lat ?? null);
  const lng = useRobotStore((state) => state.robotLocation?.lng ?? null);
  const phoneLat = useRobotStore((state) => state.phoneLocation?.lat ?? null);
  const phoneLng = useRobotStore((state) => state.phoneLocation?.lng ?? null);
  const yaw = useRobotStore((state) => state.imu.yaw);
  const hasFix = lat != null && lng != null;
  const phone =
    hasFix && phoneLat != null && phoneLng != null
      ? metersBetween(lat, lng, phoneLat, phoneLng)
      : null;
  const phoneX = phone ? Math.max(-62, Math.min(62, phone.east * 0.35)) : 0;
  const phoneY = phone ? Math.max(-62, Math.min(62, -phone.north * 0.35)) : 0;

  return (
    <section className="panel overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between px-3 py-2.5">
        <h2 className="micro">Position</h2>
        <span className="num rounded-full border border-white/10 bg-black/40 px-2 py-0.5 text-[10px] text-zinc-200">
          {hasFix ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'No GPS fix'}
        </span>
      </div>
      <div className="relative h-52 bg-[#07090d]">
        <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden>
          <defs>
            <radialGradient id="radar-wash" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(16,185,129,0.16)" />
              <stop offset="70%" stopColor="rgba(16,185,129,0)" />
            </radialGradient>
          </defs>
          <rect width="200" height="200" fill="url(#radar-wash)" />
          {Array.from({ length: 8 }, (_, index) => (
            <line
              key={`v-${index}`}
              x1={index * 25}
              y1="0"
              x2={index * 25}
              y2="200"
              stroke="rgba(255,255,255,0.05)"
            />
          ))}
          {Array.from({ length: 8 }, (_, index) => (
            <line
              key={`h-${index}`}
              x1="0"
              y1={index * 25}
              x2="200"
              y2={index * 25}
              stroke="rgba(255,255,255,0.05)"
            />
          ))}
          {[28, 52, 76].map((radius) => (
            <circle key={radius} cx="100" cy="100" r={radius} fill="none" stroke="rgba(34,211,238,0.22)" />
          ))}
          <path d="M100 8v16M100 176v16M8 100h16M176 100h16" stroke="rgba(255,255,255,0.28)" />
        </svg>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="radar-sweep h-40 w-40 rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,transparent_300deg,rgba(16,185,129,0.28)_360deg)]" />
        </div>
        <div
          className="pointer-events-none absolute left-1/2 top-1/2"
          style={{ transform: `translate(-50%, -50%) rotate(${hasFix ? yaw : 0}deg)` }}
        >
          <div className="relative h-16 w-16">
            <div className="absolute left-1/2 top-0 h-8 w-8 -translate-x-1/2 bg-[linear-gradient(to_top,rgba(16,185,129,0.55),transparent)] [clip-path:polygon(50%_0,0_100%,100%_100%)]" />
            <span className="beacon absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#10b981]/50" />
            <span className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#10b981]" />
          </div>
        </div>
        {phone ? (
          <span
            className="absolute left-1/2 top-1/2 h-2 w-2 rounded-full bg-[#22d3ee]"
            style={{ transform: `translate(calc(-50% + ${phoneX}px), calc(-50% + ${phoneY}px))` }}
          />
        ) : null}
        <span className="num pointer-events-none absolute bottom-2 left-2 text-[9px] tracking-[0.16em] text-zinc-500">
          {hasFix ? 'TAC RADAR' : 'AWAITING FIX'}
        </span>
      </div>
    </section>
  );
}
