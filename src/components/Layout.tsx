import React from 'react';
import { Outlet } from 'react-router-dom';
import { TopBar } from './TopBar';
import { BottomNav } from './BottomNav';
import { useRobotStore } from '@/store/useRobotStore';
import { cn } from '@/lib/utils';

export const Layout: React.FC = () => {
  const { demoMode, emergencyStop, connectionStatus, startDemoMode, connected } = useRobotStore();
  const showReconnect = !demoMode && (connectionStatus === 'reconnecting' || (connectionStatus === 'discovering' && !connected));
  const showOfflineCta = !demoMode && connectionStatus === 'offline' && !emergencyStop;

  return (
    <div className="relative flex flex-col h-screen overflow-hidden bg-background text-foreground">
      <div className="absolute inset-0 pointer-events-none overflow-hidden bg-[#07090d]">
        <div className="absolute inset-0 opacity-[0.35]" style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }} />
        <div className="absolute top-[-20%] left-[-10%] w-[55vw] h-[55vw] bg-primary/[0.04] rounded-full blur-[120px]" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[45vw] h-[45vw] bg-red-500/[0.03] rounded-full blur-[120px]" />
      </div>

      <TopBar />

      {demoMode && (
        <div className="relative z-20 mx-3 sm:mx-4 mt-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-center text-xs font-semibold uppercase tracking-wider text-warning">
          Demo mode — simulated robot, not connected to the Pi
        </div>
      )}

      {emergencyStop && (
        <div className="relative z-20 mx-3 sm:mx-4 mt-2 rounded-xl border border-danger/50 bg-danger/15 px-3 py-2 text-center text-xs font-semibold uppercase tracking-wider text-red-300">
          Emergency stop engaged — motors halted. Press Reset to resume.
        </div>
      )}

      {showReconnect && !emergencyStop && (
        <div className="relative z-20 mx-3 sm:mx-4 mt-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-center text-xs font-semibold uppercase tracking-wider text-primary">
          {connectionStatus === 'discovering' ? 'Searching for the robot…' : 'Reconnecting to the robot…'}
        </div>
      )}

      {showOfflineCta && (
        <div className="relative z-20 mx-3 sm:mx-4 mt-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 flex items-center justify-center gap-3 flex-wrap">
          <span className="text-xs font-medium text-muted-foreground">Robot not found.</span>
          <button
            type="button"
            onClick={startDemoMode}
            className="min-h-11 px-3 rounded-lg bg-amber-400 text-zinc-950 text-xs font-bold uppercase tracking-wider pressable"
          >
            Start demo
          </button>
        </div>
      )}
      
      <main className="flex-1 overflow-y-auto px-3 sm:px-4 pt-3 pb-36 xl:pb-32 z-10 relative hide-scrollbar">
        <Outlet />
      </main>
      
      <div className={cn("fixed bottom-3 left-3 right-3 z-50 flex justify-center")}>
        <div className="w-full max-w-lg">
          <BottomNav />
        </div>
      </div>
    </div>
  );
};
