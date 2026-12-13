import { Bluetooth, Gamepad2, Navigation, Route, User, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useRobotStore, type RobotMode } from '@/store/useRobotStore';

const MODES: { mode: RobotMode; icon: LucideIcon }[] = [
  { mode: 'Manual', icon: Gamepad2 },
  { mode: 'Autonomous', icon: Route },
  { mode: 'GPS Follow', icon: Navigation },
  { mode: 'BLE Follow', icon: Bluetooth },
  { mode: 'Human Tracking', icon: User },
];

export function ModeList() {
  const mode = useRobotStore((state) => state.mode);
  const setMode = useRobotStore((state) => state.setMode);
  const phase = useRobotStore((state) => state.phase);
  const linked = phase === 'connected';

  return (
    <section data-testid="mode-list">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-sm text-muted-foreground">Operation mode</h2>
        {!linked ? <span className="text-xs text-warning">Link required</span> : null}
      </div>
      <div role="radiogroup" aria-label="Operation mode" className="flex flex-col gap-2">
        {MODES.map((item) => {
          const active = mode === item.mode;
          const Icon = item.icon;
          return (
            <button
              key={item.mode}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => {
                void setMode(item.mode).then((result) => {
                  if (result.ok) toast.success(`Mode set to ${item.mode}`, { id: 'mode' });
                  else toast.error('Mode not changed', { id: 'mode', description: 'The robot link is down.' });
                });
              }}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left transition-[transform,opacity] duration-150 active:scale-[0.99]',
                active ? 'bg-primary text-white' : 'border border-white/10 bg-card text-foreground',
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[15px] font-medium">{item.mode}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
