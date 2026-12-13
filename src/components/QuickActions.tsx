import { useState } from 'react';
import { Lock, Pause, RefreshCw, Unlock } from 'lucide-react';
import { toast } from 'sonner';
import { sendUserCommand } from '@/lib/feedback';
import { cn } from '@/lib/utils';
import { useRobotStore } from '@/store/useRobotStore';

export function QuickActions() {
  const enabled = useRobotStore((state) => state.phase === 'connected' && !state.emergencyStop);
  const bumpStream = useRobotStore((state) => state.bumpStream);
  const [armed, setArmed] = useState(false);

  const items = [
    {
      id: 'lock',
      label: 'Lock',
      icon: Lock,
      hot: armed,
      onClick: () => {
        const result = sendUserCommand({ command: 'LOCK_FACE' }, 'Face lock sent');
        if (result.ok) setArmed(true);
      },
    },
    {
      id: 'unlock',
      label: 'Unlock',
      icon: Unlock,
      hot: false,
      onClick: () => {
        const result = sendUserCommand({ command: 'UNLOCK_TARGET' }, 'Target unlocked');
        if (result.ok) setArmed(false);
      },
    },
    {
      id: 'zero',
      label: 'Zero',
      icon: Pause,
      hot: false,
      disabled: !enabled,
      onClick: () => sendUserCommand({ left: 0, right: 0 }, 'Motors zeroed'),
    },
    {
      id: 'refresh',
      label: 'Refresh',
      icon: RefreshCw,
      hot: false,
      onClick: () => {
        bumpStream();
        toast.success('Camera refreshing', { id: 'camera-refresh' });
      },
    },
  ];

  return (
    <div data-testid="quick-actions" className="grid grid-cols-4 gap-2 sm:max-w-md">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            disabled={item.disabled}
            onClick={item.onClick}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-card text-foreground transition-[transform,opacity] duration-150 active:scale-95 disabled:opacity-40"
          >
            <Icon className={cn('h-6 w-6', item.hot && 'text-live')} />
            <span className="text-[11px] text-muted-foreground">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
