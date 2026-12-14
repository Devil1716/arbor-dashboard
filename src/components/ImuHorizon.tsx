import React from 'react';

interface ImuHorizonProps {
  imu: { roll: number; pitch: number; yaw: number };
  enabled?: boolean;
}

export const ImuHorizon: React.FC<ImuHorizonProps> = ({ imu, enabled = true }) => {
  const roll = enabled ? imu.roll : 0;
  const pitch = enabled ? imu.pitch : 0;
  const yaw = enabled ? imu.yaw : 0;
  const pitchOffset = Math.max(-28, Math.min(28, pitch * 2));

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-36 h-36 rounded-full overflow-hidden border border-white/10 bg-black shadow-[inset_0_0_20px_rgba(0,0,0,0.6)]" aria-label="IMU attitude">
        <div
          className="absolute inset-[-40%] transition-transform duration-200 ease-out"
          style={{ transform: `rotate(${roll}deg) translateY(${pitchOffset}px)` }}
        >
          <div className="h-1/2 w-full bg-[#3d6f99]" />
          <div className="h-1/2 w-full bg-[#6a4a28]" />
          <div className="absolute left-0 right-0 top-1/2 h-0.5 bg-white/90" />
        </div>
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute left-1/2 top-3 bottom-3 w-px bg-white/30 -translate-x-1/2" />
          <div className="absolute top-1/2 left-4 right-4 h-px bg-white/30 -translate-y-1/2" />
          <div className="absolute left-1/2 top-1/2 h-2 w-2 rounded-full border-2 border-primary -translate-x-1/2 -translate-y-1/2" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 type-mono text-[11px] text-center w-full">
        <div>
          <div className="text-muted-foreground">Roll</div>
          <div className="text-foreground font-semibold">{enabled ? roll.toFixed(1) : '—'}°</div>
        </div>
        <div>
          <div className="text-muted-foreground">Pitch</div>
          <div className="text-foreground font-semibold">{enabled ? pitch.toFixed(1) : '—'}°</div>
        </div>
        <div>
          <div className="text-muted-foreground">Yaw</div>
          <div className="text-foreground font-semibold">{enabled ? yaw.toFixed(1) : '—'}°</div>
        </div>
      </div>
    </div>
  );
};
