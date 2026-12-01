import React from 'react';
import { cn } from '@/lib/utils';

interface UltrasonicRadarProps {
  ultrasonics: { front: number; rear: number; left: number; right: number };
  enabled?: boolean;
}

const RANGE_CM = 200;

function colorFor(distance: number): string {
  if (distance <= 0) return 'hsl(214 12% 50%)';
  if (distance < 25) return 'hsl(0 84% 62%)';
  if (distance < 50) return 'hsl(38 96% 56%)';
  return 'hsl(190 100% 46%)';
}

function point(cx: number, cy: number, angleDeg: number, radius: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
}

export const UltrasonicRadar: React.FC<UltrasonicRadarProps> = ({ ultrasonics, enabled = true }) => {
  const size = 160;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 62;
  const readings = [
    { key: 'F', value: ultrasonics.front, angle: 0 },
    { key: 'R', value: ultrasonics.right, angle: 90 },
    { key: 'B', value: ultrasonics.rear, angle: 180 },
    { key: 'L', value: ultrasonics.left, angle: 270 },
  ] as const;

  return (
    <div className="flex flex-col items-center gap-2">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-36 h-36" role="img" aria-label="Ultrasonic proximity">
        <circle cx={cx} cy={cy} r={maxR} fill="rgba(0,0,0,0.35)" stroke="rgba(255,255,255,0.08)" />
        <circle cx={cx} cy={cy} r={maxR * 0.66} fill="none" stroke="rgba(255,255,255,0.06)" />
        <circle cx={cx} cy={cy} r={maxR * 0.33} fill="none" stroke="rgba(255,255,255,0.06)" />
        <line x1={cx} y1={cy - maxR} x2={cx} y2={cy + maxR} stroke="rgba(255,255,255,0.08)" />
        <line x1={cx - maxR} y1={cy} x2={cx + maxR} y2={cy} stroke="rgba(255,255,255,0.08)" />
        {enabled && readings.map((reading) => {
          const r = Math.max(8, Math.min(maxR, (reading.value / RANGE_CM) * maxR));
          const p = point(cx, cy, reading.angle, r);
          const origin = point(cx, cy, reading.angle, 10);
          return (
            <g key={reading.key}>
              <line x1={origin.x} y1={origin.y} x2={p.x} y2={p.y} stroke={colorFor(reading.value)} strokeWidth="2" opacity="0.7" />
              <circle cx={p.x} cy={p.y} r="5" fill={colorFor(reading.value)} className={reading.value > 0 && reading.value < 25 ? 'animate-pulse' : undefined} />
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r="7" fill="hsl(190 100% 46%)" />
      </svg>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 type-mono text-[11px] text-muted-foreground">
        {readings.map((reading) => (
          <div key={reading.key} className="flex items-center justify-between gap-2 min-w-[72px]">
            <span>{reading.key}</span>
            <span className={cn("font-semibold", reading.value > 0 && reading.value < 25 ? "text-danger" : "text-foreground")}>
              {enabled && reading.value > 0 ? `${reading.value}cm` : '—'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
