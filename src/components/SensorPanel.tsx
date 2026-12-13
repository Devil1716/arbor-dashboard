import { useRobotStore } from '@/store/useRobotStore';
import { cn } from '@/lib/utils';

function tone(cm: number, has: boolean) {
  if (!has) return { bar: 'bg-[#3A3A3C]', text: 'text-[#8E8E93]' };
  if (cm < 50) return { bar: 'bg-[#FF453A]', text: 'text-white' };
  if (cm <= 100) return { bar: 'bg-[#FF9F0A]', text: 'text-white' };
  return { bar: 'bg-[#30D158]', text: 'text-white' };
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
      <div className={cn('num text-sm font-semibold', paint.text)}>{has ? Math.round(cm) : '—'}</div>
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
    <section className="rounded-[20px] border border-white/[0.06] bg-[#1C1C1E] px-3 py-3">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="micro">Proximity</h2>
        {stale ? <span className="text-[10px] tracking-[0.12em] text-amber-300">HELD</span> : null}
      </div>
      <div className="grid grid-cols-[64px_1fr_64px] items-center gap-1">
        <Reading label="Left" cm={left} has={hasTelemetry} />
        <div className="flex flex-col items-center gap-2">
          <Reading label="Front" cm={front} has={hasTelemetry} />
          <svg viewBox="0 0 88 108" className="h-24 w-20" aria-hidden>
            <rect x="8" y="28" width="10" height="22" rx="3" fill="none" stroke="#FFFFFF" />
            <rect x="70" y="28" width="10" height="22" rx="3" fill="none" stroke="#FFFFFF" />
            <rect x="8" y="62" width="10" height="22" rx="3" fill="none" stroke="#FFFFFF" />
            <rect x="70" y="62" width="10" height="22" rx="3" fill="none" stroke="#FFFFFF" />
            <rect x="22" y="14" width="44" height="80" rx="14" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
            <rect x="34" y="28" width="20" height="6" rx="1" fill="#FFFFFF" />
          </svg>
          <Reading label="Rear" cm={rear} has={hasTelemetry} />
        </div>
        <Reading label="Right" cm={right} has={hasTelemetry} />
      </div>
      <p className="num mt-2 text-center text-[11px] text-[#8E8E93]">
        ROLL {hasTelemetry ? `${roll.toFixed(1)}°` : '—'} · PITCH {hasTelemetry ? `${pitch.toFixed(1)}°` : '—'} · YAW {hasTelemetry ? `${yaw.toFixed(1)}°` : '—'}
        {showAgents ? ` · ${winner} ${navigator.toFixed(2)} / ${hazard.toFixed(2)} / ${social.toFixed(2)}` : ''}
      </p>
    </section>
  );
}
