import { useEffect } from 'react';
import { AlertOctagon } from 'lucide-react';
import { toast } from 'sonner';
import { isTypingTarget } from '@/lib/dom';
import { useRobotStore } from '@/store/useRobotStore';

export function EStopBanner() {
  const latched = useRobotStore((state) => state.emergencyStop);
  const queued = useRobotStore((state) => state.estopQueued);
  const connected = useRobotStore((state) => state.phase === 'connected');
  const setEmergencyStop = useRobotStore((state) => state.setEmergencyStop);
  if (!latched) return null;

  return (
    <div className="flex items-center justify-between gap-3 border-t border-[#5C1A1A] bg-[#2A1212] px-4 py-2">
      <p className="text-sm text-[#F6D4D2]">
        {queued && !connected ? 'Emergency stop queued for reconnect' : 'Emergency stop latched'}
      </p>
      <button
        type="button"
        disabled={!connected}
        onClick={() => {
          const result = setEmergencyStop(false);
          if (result.ok) toast.success('Stop released', { id: 'estop' });
          else toast.error('Could not release the stop', { id: 'estop', description: 'The link has to be up.' });
        }}
        className="rounded-full bg-white/10 px-3 py-1.5 text-sm disabled:opacity-40"
      >
        Reset
      </button>
    </div>
  );
}

export function EmergencyStop({ hotkey = true }: { hotkey?: boolean }) {
  const latched = useRobotStore((state) => state.emergencyStop);
  const setEmergencyStop = useRobotStore((state) => state.setEmergencyStop);

  const trigger = () => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(30);
    const result = setEmergencyStop(true);
    if (result.queued) {
      toast.warning('Emergency stop queued', { id: 'estop', description: 'It will be sent the moment the link returns.' });
    } else if (result.ok) {
      toast.error('Emergency stop sent', { id: 'estop' });
    } else {
      toast.error('Emergency stop not delivered', { id: 'estop' });
    }
  };

  useEffect(() => {
    if (!hotkey) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.repeat || isTypingTarget(event.target)) return;
      event.preventDefault();
      if (typeof navigator.vibrate === 'function') navigator.vibrate(30);
      const result = useRobotStore.getState().setEmergencyStop(true);
      if (result.queued) {
        toast.warning('Emergency stop queued', { id: 'estop', description: 'It will be sent the moment the link returns.' });
      } else if (result.ok) {
        toast.error('Emergency stop sent', { id: 'estop' });
      } else {
        toast.error('Emergency stop not delivered', { id: 'estop' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hotkey]);

  return (
    <button
      type="button"
      aria-label="Emergency stop"
      aria-pressed={latched}
      onClick={trigger}
      className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-full bg-[#FF453A] px-5 text-sm font-semibold text-white transition-[transform,background-color] duration-150 hover:bg-[#FF5B52] active:scale-95"
    >
      <AlertOctagon className="h-4 w-4" />
      E-STOP
    </button>
  );
}
