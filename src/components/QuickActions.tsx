import { useState } from 'react';
import { Lock, Pause, RefreshCw, Unlock } from 'lucide-react';
import { toast } from 'sonner';
import { sendUserCommand } from '@/lib/feedback';
import { cn } from '@/lib/utils';
import { useRobotStore } from '@/store/useRobotStore';
import { Press } from '@/components/motion-ui';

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
    <div data-testid="quick-actions" className="grid grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.id} className="flex flex-col items-center gap-2">
            <Press
              type="button"
              disabled={item.disabled}
              onClick={item.onClick}
              aria-pressed={item.hot}
              className={cn(
                'flex h-14 w-14 items-center justify-center rounded-full border border-white/10 disabled:opacity-40',
                item.hot ? 'bg-[#0A84FF] text-white' : 'bg-[#1C1C1E] text-white',
              )}
            >
              <Icon className="h-5 w-5" />
            </Press>
            <span className="text-[11px] text-[#8E8E93]">{item.label}</span>
          </div>
        );
      })}
    </div>
  );
}
