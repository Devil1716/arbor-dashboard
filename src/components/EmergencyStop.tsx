import React from 'react';
import { useRobotStore } from '@/store/useRobotStore';
import { cn } from '@/lib/utils';

export const EmergencyStop: React.FC = () => {
  const emergencyStop = useRobotStore(state => state.emergencyStop);
  const setEmergencyStop = useRobotStore(state => state.setEmergencyStop);

  const handleClick = () => {
    setEmergencyStop(!emergencyStop);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={emergencyStop}
      aria-label={emergencyStop ? 'Reset emergency stop' : 'Emergency stop'}
      className={cn(
        "relative shrink-0 min-w-[72px] min-h-[52px] px-3 rounded-2xl font-extrabold uppercase tracking-[0.14em] text-[11px] sm:text-xs",
        "flex items-center justify-center gap-1 border transition-all pressable",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        emergencyStop
          ? "bg-zinc-100 text-zinc-950 border-white shadow-[0_0_20px_rgba(255,255,255,0.25)] focus-visible:ring-white"
          : "bg-gradient-to-b from-red-500 to-red-700 text-white border-red-400/60 shadow-[0_6px_18px_rgba(220,38,38,0.45)] focus-visible:ring-red-400",
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", emergencyStop ? "bg-red-600 animate-pulse" : "bg-white")} />
      {emergencyStop ? 'Reset' : 'Stop'}
    </button>
  );
};
