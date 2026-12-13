import { useRobotStore } from '@/store/useRobotStore';
import { cn } from '@/lib/utils';

const SIDES = ['front', 'rear', 'left', 'right'] as const;

export function SensorPanel() {
  const ultrasonics = useRobotStore((state) => state.ultrasonics);
  const roll = useRobotStore((state) => state.imu.roll);
  const pitch = useRobotStore((state) => state.imu.pitch);
  const yaw = useRobotStore((state) => state.imu.yaw);
  const hasTelemetry = useRobotStore((state) => state.lastTelemetryAt != null);
  const stale = useRobotStore((state) => state.telemetryStale);
  const navigator = useRobotStore((state) => state.ros2Agents.navigator);
  const hazard = useRobotStore((state) => state.ros2Agents.hazard);
  const social = useRobotStore((state) => state.ros2Agents.social);
  const winner = useRobotStore((state) => state.ros2Agents.activeWinner);
  const nearest = Math.min(ultrasonics.front, ultrasonics.rear, ultrasonics.left, ultrasonics.right);
  const warning = hasTelemetry && nearest < 25;
  const showAgents = hasTelemetry && (winner !== 'None' || navigator + hazard + social > 0);

  return (
    <section className="rounded-2xl border border-white/10 bg-card px-4 py-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm text-muted-foreground">Proximity</h2>
        {stale ? <span className="text-xs text-warning">Held</span> : null}
        {warning ? <span className="text-xs text-destructive">Collision · {Math.round(nearest)} cm</span> : null}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {SIDES.map((side) => {
          const value = ultrasonics[side];
          const close = hasTelemetry && value < 25;
          return (
            <div key={side} className={cn('rounded-xl bg-background px-2 py-3 text-center', close && 'bg-[#3A1717]')}>
              <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{side}</div>
              <div className={cn('num mt-1 text-lg font-medium', close ? 'text-destructive' : 'text-foreground')}>
                {hasTelemetry ? Math.round(value) : '—'}
              </div>
              <div className="text-[10px] text-muted-foreground">cm</div>
            </div>
          );
        })}
      </div>
      <p className="num mt-3 text-[13px] text-muted-foreground">
        Roll {hasTelemetry ? roll.toFixed(1) : '—'} · Pitch {hasTelemetry ? pitch.toFixed(1) : '—'} · Yaw {hasTelemetry ? yaw.toFixed(1) : '—'}
      </p>
      {showAgents ? (
        <p className="num mt-1 text-[13px] text-muted-foreground">
          {winner} · nav {navigator.toFixed(2)} · hazard {hazard.toFixed(2)} · social {social.toFixed(2)}
        </p>
      ) : null}
    </section>
  );
}
