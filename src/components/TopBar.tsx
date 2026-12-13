import { useState } from 'react';
import { Drawer } from 'vaul';
import { formatLatency, phaseLabel } from '@/lib/connection';
import { cn } from '@/lib/utils';
import { useRobotStore } from '@/store/useRobotStore';
import { ConnectionPanel } from '@/components/ConnectionPanel';

function BatteryGauge() {
  const battery = useRobotStore((state) => state.battery);
  const hasTelemetry = useRobotStore((state) => state.lastTelemetryAt != null);
  const stale = useRobotStore((state) => state.telemetryStale);
  const level = hasTelemetry ? Math.max(0, Math.min(100, battery)) : 0;
  const filled = Math.round(level / 25);

  return (
    <div className="flex items-center gap-2" data-testid="battery-bar">
      <div className="flex h-3.5 items-center gap-0.5 rounded-[4px] border border-white/20 px-0.5" aria-hidden>
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={cn(
              'h-2 w-1.5 rounded-[1px]',
              !hasTelemetry || stale ? 'bg-white/20' : index < filled ? 'bg-[#10b981]' : 'bg-white/10',
            )}
          />
        ))}
      </div>
      <span className="num text-sm font-semibold tracking-tight">{hasTelemetry ? `${Math.round(battery)}%` : '—'}</span>
      {stale ? <span className="micro text-warning">Held</span> : null}
    </div>
  );
}

function ConnectionPill({ onOpen }: { onOpen: () => void }) {
  const phase = useRobotStore((state) => state.phase);
  const latencyMs = useRobotStore((state) => state.latencyMs);
  const attempt = useRobotStore((state) => state.reconnectAttempt);
  const live = phase === 'connected';
  const offline = phase === 'offline';
  let label = phaseLabel(phase);
  if (live) label = `Connected · ${formatLatency(latencyMs)}`;
  else if (phase === 'reconnecting') label = attempt > 0 ? `Reconnecting · ${attempt}` : 'Reconnecting';

  return (
    <button
      type="button"
      data-testid="connection-status"
      data-phase={phase}
      onClick={onOpen}
      className={cn(
        'inline-flex max-w-[11.5rem] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
        live && 'border-[#10b981]/45 bg-[#10b981]/12 text-[#10b981]',
        !live && !offline && 'border-amber-400/40 bg-amber-400/10 text-amber-300',
        offline && 'border-white/10 bg-white/5 text-zinc-400',
      )}
    >
      <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full bg-current', live && 'beacon')} />
      <span className="truncate">{label}</span>
    </button>
  );
}

export function TopBar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#050608]/95 px-3 pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <h1 className="shrink-0 text-[15px] font-semibold tracking-[0.18em]">ARBOR</h1>
          <ConnectionPill onOpen={() => setOpen(true)} />
        </div>
        <BatteryGauge />
      </div>
      <Drawer.Root open={open} onOpenChange={setOpen} shouldScaleBackground={false} noBodyStyles>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/70" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 flex max-h-[88dvh] flex-col rounded-t-2xl border border-white/[0.07] bg-[#111318] outline-none">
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
