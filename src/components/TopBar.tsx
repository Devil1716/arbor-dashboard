import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Drawer } from 'vaul';
import { formatLatency, phaseLabel } from '@/lib/connection';
import { cn } from '@/lib/utils';
import { useRobotStore } from '@/store/useRobotStore';
import { ConnectionPanel } from '@/components/ConnectionPanel';

function BatteryBar() {
  const battery = useRobotStore((state) => state.battery);
  const hasTelemetry = useRobotStore((state) => state.lastTelemetryAt != null);
  const stale = useRobotStore((state) => state.telemetryStale);
  const level = hasTelemetry ? Math.max(0, Math.min(100, battery)) / 100 : 0;

  return (
    <div className="mt-2 flex items-center gap-2">
      <div className="h-1 w-24 overflow-hidden rounded-full bg-white/10" data-testid="battery-bar">
        <div
          className={cn('h-full w-full origin-left', stale || !hasTelemetry ? 'bg-white/30' : 'bg-live')}
          style={{ transform: `scaleX(${level})` }}
        />
      </div>
      <span className="num text-[13px]">{hasTelemetry ? `${Math.round(battery)}%` : '—'}</span>
      {stale ? <span className="text-[11px] tracking-wide text-warning">Held</span> : null}
    </div>
  );
}

function ConnectionButton({ onOpen }: { onOpen: () => void }) {
  const phase = useRobotStore((state) => state.phase);
  const latencyMs = useRobotStore((state) => state.latencyMs);
  const attempt = useRobotStore((state) => state.reconnectAttempt);
  const live = phase === 'connected';
  let label = phaseLabel(phase);
  if (live) label = `Connected · ${formatLatency(latencyMs)}`;
  else if (phase === 'reconnecting' && attempt > 0) label = `Reconnecting · try ${attempt}`;

  return (
    <button
      type="button"
      data-testid="connection-status"
      data-phase={phase}
      onClick={onOpen}
      className="mt-1.5 flex items-center gap-2"
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', live ? 'bg-live' : phase === 'offline' ? 'bg-destructive' : 'bg-warning')} />
      <span className={cn('text-[13px]', live ? 'text-live' : 'text-muted-foreground')}>{label}</span>
    </button>
  );
}

export function TopBar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-background px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="mx-auto w-full max-w-6xl">
        <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-1">
          <h1 className="text-[22px] font-semibold tracking-tight">ARBOR</h1>
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        </button>
        <BatteryBar />
        <ConnectionButton onOpen={() => setOpen(true)} />
      </div>
      <Drawer.Root open={open} onOpenChange={setOpen} shouldScaleBackground={false} noBodyStyles>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/70" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-2xl border border-white/10 bg-[#141618] outline-none">
            <Drawer.Handle className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-white/20" />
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
