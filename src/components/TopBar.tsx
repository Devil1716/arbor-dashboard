import { useState } from 'react';
import { Drawer } from 'vaul';
import { formatLatency, phaseLabel } from '@/lib/connection';
import { cn } from '@/lib/utils';
import { useRobotStore } from '@/store/useRobotStore';
import { ConnectionPanel } from '@/components/ConnectionPanel';

function BatteryReadout() {
  const battery = useRobotStore((state) => state.battery);
  const hasTelemetry = useRobotStore((state) => state.lastTelemetryAt != null);
  const stale = useRobotStore((state) => state.telemetryStale);
  const level = hasTelemetry ? Math.max(0, Math.min(100, battery)) / 100 : 0;

  return (
    <div className="flex items-center gap-2" data-testid="battery-bar">
      <svg viewBox="0 0 28 14" className="h-3.5 w-7" aria-hidden>
        <rect x="0.6" y="0.6" width="23" height="12.8" rx="2.5" fill="none" stroke="#8E8E93" strokeWidth="1.2" />
        <rect x="24.4" y="4.2" width="2.4" height="5.6" rx="0.8" fill="#8E8E93" />
        <rect x="2" y="2" width="20" height="10" rx="1.4" fill="#26262A" />
        <rect x="2" y="2" width={20 * level} height="10" rx="1.4" fill={stale || !hasTelemetry ? '#3A3A3C' : '#FFFFFF'} />
      </svg>
      <span className="num text-[15px] font-semibold tracking-tight">{hasTelemetry ? `${Math.round(battery)}%` : '—'}</span>
    </div>
  );
}

function ClockReadout() {
  const uptime = useRobotStore((state) => state.uptime);
  const hasTelemetry = useRobotStore((state) => state.lastTelemetryAt != null);
  return <>T+ {hasTelemetry ? uptime : '00:00:00'}</>;
}

function StatusButton({ onOpen }: { onOpen: () => void }) {
  const phase = useRobotStore((state) => state.phase);
  const latencyMs = useRobotStore((state) => state.latencyMs);
  const attempt = useRobotStore((state) => state.reconnectAttempt);
  const live = phase === 'connected';
  const busy = phase === 'discovering' || phase === 'connecting' || phase === 'reconnecting';
  let label = 'Offline';
  if (live) label = 'Online';
  else if (busy) label = phase === 'reconnecting' && attempt > 0 ? `Reconnecting ${attempt}` : phaseLabel(phase);

  return (
    <button
      type="button"
      data-testid="connection-status"
      data-phase={phase}
      onClick={onOpen}
      className="flex min-w-0 items-center gap-2 text-left"
    >
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', live ? 'bg-[#30D158]' : busy ? 'bg-[#FF9F0A]' : 'bg-[#8E8E93]')} />
      <span className="truncate text-[15px] font-medium text-white">{live ? 'Nominal' : label}</span>
      {live ? <span className="num shrink-0 text-[13px] text-[#8E8E93]">{formatLatency(latencyMs)}</span> : null}
    </button>
  );
}

export function TopBar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-black px-4 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto grid h-14 w-full max-w-6xl grid-cols-[1fr_auto] items-center gap-3 lg:grid-cols-[1fr_auto_1fr]">
        <div className="flex min-w-0 items-center gap-4">
          <h1 className="shrink-0 text-[17px] font-semibold tracking-tight">ARBOR</h1>
          <StatusButton onOpen={() => setOpen(true)} />
        </div>
        <span className="num hidden text-center text-[13px] tracking-[0.14em] text-[#8E8E93] lg:block">
          <ClockReadout />
        </span>
        <div className="justify-self-end">
          <BatteryReadout />
        </div>
      </div>
      <Drawer.Root open={open} onOpenChange={setOpen} shouldScaleBackground={false} noBodyStyles>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/70" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-[22px] bg-[#1C1C1E] outline-none">
            <Drawer.Handle className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-[#3A3A3C]" />
            <Drawer.Title className="sr-only">Pi link</Drawer.Title>
            <Drawer.Description className="sr-only">Choose a robot endpoint or rediscover the Pi.</Drawer.Description>
            <div className="overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
              <ConnectionPanel />
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </header>
  );
}
