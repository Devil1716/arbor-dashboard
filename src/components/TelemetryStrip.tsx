import { useRobotStore } from '@/store/useRobotStore';
import { cn } from '@/lib/utils';

export function TelemetryStrip() {
  const cpu = useRobotStore((state) => state.cpuUsage);
  const ram = useRobotStore((state) => state.ramUsage);
  const temperature = useRobotStore((state) => state.temperature);
  const uptime = useRobotStore((state) => state.uptime);
  const hasTelemetry = useRobotStore((state) => state.lastTelemetryAt != null);
  const stale = useRobotStore((state) => state.telemetryStale);
  const hot = hasTelemetry && temperature > 70;

  const cells = [
    { label: 'CPU', value: hasTelemetry ? `${Math.round(cpu)}%` : '—', fill: hasTelemetry ? cpu / 100 : 0, color: 'bg-[#22d3ee]' },
    { label: 'RAM', value: hasTelemetry ? `${Math.round(ram)}%` : '—', fill: hasTelemetry ? ram / 100 : 0, color: 'bg-[#10b981]' },
    { label: 'Temp', value: hasTelemetry ? `${Math.round(temperature)}°` : '—', fill: hasTelemetry ? Math.min(1, temperature / 100) : 0, color: hot ? 'bg-[#ff2e4c]' : 'bg-[#f59e0b]', warn: hot },
    { label: 'Uptime', value: hasTelemetry ? uptime : '—', fill: hasTelemetry ? 1 : 0, color: 'bg-white/70' },
  ];

  return (
    <section data-testid="telemetry-strip" className="panel grid grid-cols-4 overflow-hidden rounded-2xl">
      {cells.map((cell, index) => (
        <div key={cell.label} className={cn('px-2 py-2.5 text-center', index > 0 && 'border-l border-white/[0.07]')}>
          <div className="micro">{cell.label}</div>
          <div className={cn('num mt-1 text-sm font-semibold', cell.warn ? 'text-[#ff2e4c]' : 'text-white')}>{cell.value}</div>
          <div className="mx-auto mt-1.5 h-0.5 w-10 overflow-hidden rounded-full bg-white/10">
            <div className={cn('h-full w-full origin-left', cell.color)} style={{ transform: `scaleX(${Math.max(0, Math.min(1, cell.fill))})` }} />
          </div>
        </div>
      ))}
      {stale ? <div className="col-span-4 border-t border-white/[0.07] py-1 text-center text-[10px] tracking-[0.12em] text-amber-300">HELD</div> : null}
    </section>
  );
}
