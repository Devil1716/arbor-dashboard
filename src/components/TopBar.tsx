import React from 'react';
import { useRobotStore } from '@/store/useRobotStore';

export const TopBar: React.FC = () => {
  const { connected, wsUrl } = useRobotStore();

  return (
    <div className="sticky top-0 z-40 flex flex-col gap-2 p-4 bg-[#12141a]/95 backdrop-blur-3xl border-b border-white/5 mx-2 mt-2 rounded-2xl shadow-xl">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-black tracking-widest text-white shadow-[0_0_10px_rgba(255,255,255,0.2)]">ARBOR</h1>
        <div className="flex items-center gap-2">
          {wsUrl && (
            <span className="text-[10px] text-muted-foreground mr-1 px-2 py-0.5 rounded-full bg-[#1a1c23] border border-white/5 max-w-[120px] truncate font-mono">
              {wsUrl}
            </span>
          )}
          <div className={`h-2.5 w-2.5 rounded-full ${connected ? 'bg-primary' : 'bg-red-500'} ${connected ? 'shadow-[0_0_12px_rgba(14,165,233,0.8)]' : 'shadow-[0_0_12px_rgba(239,68,68,0.8)]'}`} />
          <span className="text-[10px] font-bold text-white uppercase tracking-wider">{connected ? 'Online' : 'Offline'}</span>
        </div>
      </div>
    </div>
  );
};
