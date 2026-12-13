import { Bluetooth, Gamepad2, Navigation, Route, User, type LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { useRobotStore, type RobotMode } from '@/store/useRobotStore';
import { Press, SlidePill } from '@/components/motion-ui';

const MODES: { mode: RobotMode; hint: string; icon: LucideIcon }[] = [
  { mode: 'Manual', hint: 'Direct stick', icon: Gamepad2 },
  { mode: 'Autonomous', hint: 'Waypoint', icon: Route },
  { mode: 'GPS Follow', hint: 'Phone fix', icon: Navigation },
  { mode: 'BLE Follow', hint: 'Beacon', icon: Bluetooth },
  { mode: 'Human Tracking', hint: 'Vision', icon: User },
];

export function ModeList() {
  const mode = useRobotStore((state) => state.mode);
  const setMode = useRobotStore((state) => state.setMode);
  const linked = useRobotStore((state) => state.phase === 'connected');

  return (
    <section data-testid="mode-list" className="rounded-[22px] bg-[#141416] p-3">
      <div className="mb-2 flex items-center justify-between px-0.5">
        <h2 className="micro">Operation mode</h2>
        {!linked ? <span className="text-[11px] tracking-[0.1em] text-[#FB923C]">LINK REQUIRED</span> : null}
      </div>
      <div role="radiogroup" aria-label="Operation mode" className="grid grid-cols-2 gap-2">
        {MODES.map((item) => {
          const active = mode === item.mode;
          const Icon = item.icon;
          return (
            <Press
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
                'relative flex items-center gap-2 overflow-hidden rounded-2xl px-3 py-3 text-left',
                active ? 'text-black' : 'bg-[#1E1E22] text-white',
              )}
            >
              {active ? <SlidePill id="mode-glow" className="rounded-2xl bg-white" /> : null}
              <Icon className="relative h-4 w-4 shrink-0" />
              <span className="relative min-w-0">
                <span className="block truncate text-[13px] font-medium">{item.mode}</span>
                <span className={cn('block truncate text-[10px]', active ? 'text-black/60' : 'text-[#8E8E93]')}>{item.hint}</span>
              </span>
            </Press>
          );
        })}
      </div>
    </section>
  );
}
