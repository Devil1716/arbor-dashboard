import React, { useEffect, useState } from 'react';
import { Battery, BatteryLow, BatteryMedium, BatteryWarning, Signal, SignalLow, SignalMedium, SignalZero, WifiOff } from 'lucide-react';
import { useRobotStore } from '@/store/useRobotStore';
import { cn, formatTelemetryAge } from '@/lib/utils';

function BatteryIcon({ level }: { level: number }) {
  if (level <= 15) return <BatteryWarning className="w-4 h-4" />;
  if (level <= 35) return <BatteryLow className="w-4 h-4" />;
  if (level <= 70) return <BatteryMedium className="w-4 h-4" />;
  return <Battery className="w-4 h-4" />;
}

function WifiIcon({ strength }: { strength: string }) {
  if (strength === 'Strong') return <Signal className="w-4 h-4" />;
  if (strength === 'Medium') return <SignalMedium className="w-4 h-4" />;
  if (strength === 'Weak') return <SignalLow className="w-4 h-4" />;
  return <SignalZero className="w-4 h-4" />;
}

export const TopBar: React.FC = () => {
  const { connected, connectionStatus, demoMode, wsUrl, battery, wifiStrength, lastTelemetryAt } = useRobotStore();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const statusLabel = demoMode
    ? 'Demo'
    : connectionStatus === 'connected' && connected
      ? 'Live'
      : connectionStatus === 'reconnecting'
        ? 'Reconnecting'
        : connectionStatus === 'discovering'
          ? 'Searching'
          : 'Offline';

  const stale = !!lastTelemetryAt && now - lastTelemetryAt > 4000;
  const quality = demoMode
    ? 'demo'
    : !connected
      ? 'off'
      : stale
        ? 'stale'
        : 'live';

  const batteryTone = battery <= 15 ? 'text-danger' : battery <= 35 ? 'text-warning' : 'text-foreground';

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-4">
      <div className="glass-panel rounded-2xl px-3 py-2.5 sm:px-4 flex items-center gap-3 min-h-[52px]">
        <div className="flex items-center gap-2 shrink-0">
          <span className={cn(
            "h-6 w-6 rounded-md grid place-items-center border",
            (connected || demoMode) ? "bg-primary/15 border-primary/40" : "bg-white/5 border-white/15",
          )}>
            <span className={cn(
              "h-2 w-2 rounded-sm",
              (connected || demoMode) ? "bg-primary shadow-[0_0_8px_hsl(var(--primary))]" : "bg-muted-foreground",
            )} />
          </span>
          <h1 className="text-lg sm:text-xl font-extrabold tracking-[0.22em] text-foreground">ARBOR</h1>
        </div>

        <div
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 h-8 text-[11px] font-semibold uppercase tracking-wider border",
            quality === 'live' && "bg-ok/15 text-ok border-ok/30",
            quality === 'demo' && "bg-warning/15 text-warning border-warning/30",
            quality === 'stale' && "bg-warning/15 text-warning border-warning/30",
            quality === 'off' && "bg-danger/15 text-danger border-danger/30",
          )}
        >
          <span className={cn(
            "h-1.5 w-1.5 rounded-full",
            quality === 'live' && "bg-ok shadow-[0_0_8px_hsl(var(--ok))]",
            quality === 'demo' && "bg-warning animate-pulse",
            quality === 'stale' && "bg-warning animate-pulse",
            quality === 'off' && "bg-danger",
          )} />
          {statusLabel}
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3 min-w-0">
          {(connected || demoMode) && (
            <>
              <div className={cn("flex items-center gap-1.5 type-mono text-xs font-medium", batteryTone)} title="Battery">
                <BatteryIcon level={battery} />
                <span>{Math.round(battery)}%</span>
              </div>
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-muted-foreground" title={`Wi-Fi ${wifiStrength}`}>
                {wifiStrength === 'Disconnected' ? <WifiOff className="w-4 h-4" /> : <WifiIcon strength={wifiStrength} />}
                <span className="uppercase tracking-wide">{wifiStrength}</span>
              </div>
            </>
          )}
          <div className="hidden md:block type-mono text-[11px] text-muted-foreground truncate max-w-[160px]" title={wsUrl ?? undefined}>
            {demoMode ? 'demo://local' : wsUrl ? wsUrl.replace(/^wss?:\/\//, '') : 'Not linked'}
          </div>
          <div className="type-mono text-[11px] text-muted-foreground whitespace-nowrap">
            {formatTelemetryAge(lastTelemetryAt, now)}
          </div>
        </div>
      </div>
    </header>
  );
};
