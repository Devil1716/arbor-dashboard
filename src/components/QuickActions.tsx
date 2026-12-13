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
    <div data-testid="quick-actions" className="grid grid-cols-4 gap-2">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            disabled={item.disabled}
            onClick={item.onClick}
            className="raised flex h-11 items-center justify-center gap-1.5 rounded-xl text-[11px] font-medium text-zinc-200 transition-[transform,opacity] duration-150 active:scale-95 disabled:opacity-40"
          >
            <Icon className={cn('h-4 w-4', item.hot && 'text-[#10b981]')} />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
