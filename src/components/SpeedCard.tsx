import { Minus, Plus } from 'lucide-react';
import { speedPreset } from '@/lib/drive';
import { useRobotStore } from '@/store/useRobotStore';

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <span>
      <span className="num text-foreground">{value}</span>
      {unit ? <span>{unit}</span> : null} {label}
    </span>
  );
}

export function SpeedCard() {
  const maxSpeed = useRobotStore((state) => state.maxSpeed);
  const setMaxSpeed = useRobotStore((state) => state.setMaxSpeed);
  const cpu = useRobotStore((state) => state.cpuUsage);
  const ram = useRobotStore((state) => state.ramUsage);
  const temperature = useRobotStore((state) => state.temperature);
  const uptime = useRobotStore((state) => state.uptime);
  const stale = useRobotStore((state) => state.telemetryStale);
  const hasTelemetry = useRobotStore((state) => state.lastTelemetryAt != null);
  const hot = temperature > 70;

  const step = (delta: number) => setMaxSpeed(maxSpeed + delta);

  return (
    <section data-testid="speed-card" className="rounded-2xl border border-white/10 bg-card px-4 py-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm text-muted-foreground">Speed limit</h2>
        <span className="text-xs text-muted-foreground">{speedPreset(maxSpeed)}</span>
      </div>
      <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full w-full origin-left bg-foreground/80"
          style={{ transform: `scaleX(${maxSpeed / 100})` }}
        />
      </div>
      <p className="mt-3 text-[13px] leading-5 text-muted-foreground">
        {hasTelemetry ? (
          <>
            {stale ? <span className="text-warning">Held · </span> : null}
            <Metric label="CPU" value={String(Math.round(cpu))} unit="%" />
            <span> · </span>
            <Metric label="RAM" value={String(Math.round(ram))} unit="%" />
            <span> · </span>
            <span className={hot ? 'text-destructive' : undefined}>
              <span className="num text-foreground">{Math.round(temperature)}</span>°
            </span>
            <span> · </span>
            <span className="num text-foreground">{uptime}</span>
          </>
        ) : (
          'Waiting for telemetry'
        )}
      </p>
      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          aria-label="Decrease speed"
          onClick={() => step(-5)}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-background transition-[transform,opacity] duration-150 active:scale-95"
        >
          <Minus className="h-5 w-5" />
        </button>
        <div className="text-center">
          <div className="num text-[40px] font-medium leading-none tracking-tight">{maxSpeed}</div>
          <div className="mt-1 text-xs text-muted-foreground">percent</div>
        </div>
        <button
          type="button"
          aria-label="Increase speed"
          onClick={() => step(5)}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-background transition-[transform,opacity] duration-150 active:scale-95"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>
    </section>
  );
}
