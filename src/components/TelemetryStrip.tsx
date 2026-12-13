import { useEffect, useState } from 'react';
import { useRobotStore } from '@/store/useRobotStore';

function Ring({ value, color, label }: { value: number | null; color: string; label: string }) {
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const amount = value == null ? 0 : Math.max(0, Math.min(100, value)) / 100;
  return (
    <div className="flex flex-col items-center gap-2">
      <svg width="76" height="76" viewBox="0 0 76 76" aria-hidden>
        <circle cx="38" cy="38" r={radius} fill="none" stroke="#2C2C2E" strokeWidth="4" />
        <circle
          cx="38"
          cy="38"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - amount)}
          transform="rotate(-90 38 38)"
        />
        <text x="38" y="42" textAnchor="middle" fill="#FFFFFF" fontSize="13" fontWeight="600">
          {value == null ? '—' : `${Math.round(value)}${label === 'Temp' ? '°' : '%'}`}
        </text>
      </svg>
      <span className="micro">{label}</span>
    </div>
  );
}

function Sparkline() {
  const [samples, setSamples] = useState<number[]>([]);

  useEffect(() => {
    const seed = window.setTimeout(() => {
      const current = useRobotStore.getState().latencyMs;
      if (current != null) setSamples([current, current]);
    }, 0);
    const unsubscribe = useRobotStore.subscribe((state, previous) => {
      if (state.latencyMs == null || state.latencyMs === previous.latencyMs) return;
      setSamples((history) => [...history, state.latencyMs as number].slice(-28));
    });
    return () => {
      window.clearTimeout(seed);
      unsubscribe();
    };
  }, []);

  const width = 280;
  const height = 36;
  const points = samples.length > 1 ? samples : samples.length === 1 ? [samples[0], samples[0]] : [0, 0];
  const max = Math.max(20, ...points);
  const line = points
    .map((sample, index) => {
      const x = (index / (points.length - 1)) * width;
      const y = height - (sample / max) * (height - 4) - 2;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-3 h-9 w-full" aria-hidden>
      <polyline fill="none" stroke="#0A84FF" strokeWidth="1.5" points={line} />
    </svg>
  );
}

export function TelemetryStrip() {
  const cpu = useRobotStore((state) => state.cpuUsage);
  const ram = useRobotStore((state) => state.ramUsage);
  const temperature = useRobotStore((state) => state.temperature);
  const uptime = useRobotStore((state) => state.uptime);
  const hasTelemetry = useRobotStore((state) => state.lastTelemetryAt != null);
  const stale = useRobotStore((state) => state.telemetryStale);
  const latencyMs = useRobotStore((state) => state.latencyMs);

  return (
    <section data-testid="telemetry-strip" className="rounded-[20px] border border-white/[0.06] bg-[#1C1C1E] px-4 py-4">
      <div className="grid grid-cols-3">
        <Ring value={hasTelemetry ? cpu : null} color="#0A84FF" label="CPU" />
        <Ring value={hasTelemetry ? ram : null} color="#30D158" label="RAM" />
        <Ring value={hasTelemetry ? temperature : null} color={hasTelemetry && temperature > 70 ? '#FF453A' : '#FF9F0A'} label="Temp" />
      </div>
      <div className="mt-3 border-t border-white/[0.06] pt-3">
        <div className="flex items-baseline justify-between">
          <span className="micro">Link latency</span>
          <span className="num text-[13px] font-medium">{latencyMs == null ? '—' : `${Math.round(latencyMs)} ms`}</span>
        </div>
        <Sparkline />
      </div>
      <div className="mt-1 flex items-baseline justify-between">
        <span className="micro">Uptime</span>
        <span className="num text-sm font-semibold">{hasTelemetry ? uptime : '—'}</span>
      </div>
      {stale ? <p className="micro mt-2 text-center">Held</p> : null}
    </section>
  );
}
