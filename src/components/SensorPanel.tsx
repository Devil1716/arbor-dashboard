import { useRobotStore } from '@/store/useRobotStore';
import { cn } from '@/lib/utils';

function tone(cm: number, has: boolean) {
  if (!has) return { bar: 'bg-white/15', text: 'text-zinc-500' };
  if (cm < 50) return { bar: 'bg-red-500', text: 'text-red-400' };
  if (cm <= 100) return { bar: 'bg-amber-400', text: 'text-amber-300' };
  return { bar: 'bg-[#10b981]', text: 'text-emerald-300' };
}

function Bar({ cm, has }: { cm: number; has: boolean }) {
  const paint = tone(cm, has);
  const fill = has ? Math.max(0.18, Math.min(1, (160 - cm) / 160)) : 0.18;
  return (
    <div className="mx-auto h-1.5 w-14 overflow-hidden rounded-full bg-white/10">
      <div className={cn('h-full w-full origin-left', paint.bar)} style={{ transform: `scaleX(${fill})` }} />
    </div>
  );
}

function Reading({ label, cm, has }: { label: string; cm: number; has: boolean }) {
  const paint = tone(cm, has);
  return (
    <div className="text-center">
      <div className="micro">{label}</div>
      <div className={cn('num text-sm font-semibold', paint.text, has && cm < 50 && 'danger-pulse')}>{has ? Math.round(cm) : '—'}</div>
      <Bar cm={cm} has={has} />
    </div>
  );
}

export function SensorPanel() {
  const front = useRobotStore((state) => state.ultrasonics.front);
  const rear = useRobotStore((state) => state.ultrasonics.rear);
  const left = useRobotStore((state) => state.ultrasonics.left);
  const right = useRobotStore((state) => state.ultrasonics.right);
  const roll = useRobotStore((state) => state.imu.roll);
  const pitch = useRobotStore((state) => state.imu.pitch);
  const yaw = useRobotStore((state) => state.imu.yaw);
  const hasTelemetry = useRobotStore((state) => state.lastTelemetryAt != null);
  const stale = useRobotStore((state) => state.telemetryStale);
  const navigator = useRobotStore((state) => state.ros2Agents.navigator);
  const hazard = useRobotStore((state) => state.ros2Agents.hazard);
  const social = useRobotStore((state) => state.ros2Agents.social);
  const winner = useRobotStore((state) => state.ros2Agents.activeWinner);
  const showAgents = hasTelemetry && (winner !== 'None' || navigator + hazard + social > 0);

  return (
    <section className="panel rounded-2xl px-3 py-3">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="micro">Proximity</h2>
        {stale ? <span className="text-[10px] tracking-[0.12em] text-amber-300">HELD</span> : null}
      </div>
      <div className="grid grid-cols-[64px_1fr_64px] items-center gap-1">
        <Reading label="Left" cm={left} has={hasTelemetry} />
        <div className="flex flex-col items-center gap-2">
          <Reading label="Front" cm={front} has={hasTelemetry} />
          <div className="relative flex h-28 w-28 items-center justify-center">
            <div className="radar-sweep absolute h-28 w-28 rounded-full bg-[conic-gradient(from_0deg,transparent_0deg,transparent_300deg,rgba(16,185,129,0.35)_360deg)]" />
            <div className="absolute h-20 w-20 rounded-full border border-[#10b981]/25" />
            <div className="absolute h-12 w-12 rounded-full border border-[#22d3ee]/25" />
          <svg viewBox="0 0 88 108" className="relative h-24 w-20" aria-hidden>
            <rect x="8" y="28" width="10" height="22" rx="3" fill="#27272a" />
            <rect x="70" y="28" width="10" height="22" rx="3" fill="#27272a" />
            <rect x="8" y="62" width="10" height="22" rx="3" fill="#27272a" />
            <rect x="70" y="62" width="10" height="22" rx="3" fill="#27272a" />
            <rect x="22" y="14" width="44" height="80" rx="14" fill="#181b22" stroke="#10b981" strokeWidth="1.5" />
            <rect x="32" y="26" width="24" height="10" rx="2" fill="#22d3ee" />
            <circle cx="44" cy="52" r="9" fill="#0c1016" stroke="#10b981" strokeWidth="1.5" />
            <circle cx="44" cy="52" r="3" fill="#10b981" />
          </svg>
          </div>
          <Reading label="Rear" cm={rear} has={hasTelemetry} />
        </div>
        <Reading label="Right" cm={right} has={hasTelemetry} />
      </div>
      <p className="num mt-2 text-center text-[11px] text-zinc-400">
        Roll {hasTelemetry ? roll.toFixed(1) : '—'} · Pitch {hasTelemetry ? pitch.toFixed(1) : '—'} · Yaw {hasTelemetry ? yaw.toFixed(1) : '—'}
        {showAgents ? ` · ${winner} ${navigator.toFixed(2)} / ${hazard.toFixed(2)} / ${social.toFixed(2)}` : ''}
      </p>
    </section>
  );
}
