import { useEffect, useRef, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { dpadVector, type DpadDirection } from '@/lib/drive';
import { isTypingTarget } from '@/lib/dom';
import { cn } from '@/lib/utils';
import { wsService } from '@/lib/ws';
import { useRobotStore } from '@/store/useRobotStore';

const KEYS: Record<string, DpadDirection> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

export function DPad() {
  const enabled = useRobotStore((state) => state.phase === 'connected' && !state.emergencyStop);
  const maxSpeed = useRobotStore((state) => state.maxSpeed);
  const enabledRef = useRef(enabled);
  const speedRef = useRef(maxSpeed);
  useEffect(() => {
    enabledRef.current = enabled;
    speedRef.current = maxSpeed;
  });

  const sendDir = (dir: DpadDirection) => {
    if (!enabledRef.current) return;
    wsService.send(dpadVector(dir, speedRef.current));
  };
  const stop = () => {
    if (!enabledRef.current) return;
    wsService.send({ left: 0, right: 0 });
  };

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const dir = KEYS[event.key];
      if (!dir || isTypingTarget(event.target) || !enabledRef.current || event.repeat) return;
      event.preventDefault();
      if (!enabledRef.current) return;
      wsService.send(dpadVector(dir, speedRef.current));
    };
    const up = (event: KeyboardEvent) => {
      if (!KEYS[event.key] || !enabledRef.current) return;
      wsService.send({ left: 0, right: 0 });
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const pad = (dir: DpadDirection, icon: ReactNode, label: string) => (
    <button
      type="button"
      aria-label={label}
      disabled={!enabled}
      className={cn(
        'flex h-16 w-16 touch-none items-center justify-center rounded-2xl border border-white/10 bg-card transition-[transform,opacity] duration-150 active:scale-95 disabled:opacity-40',
      )}
      onPointerDown={(event) => {
        event.preventDefault();
        sendDir(dir);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
    >
      {icon}
    </button>
  );

  return (
    <div className="relative mx-auto w-fit" aria-disabled={!enabled}>
      <div className="grid grid-cols-3 grid-rows-3 gap-2">
        <div />
        {pad('up', <ChevronUp className="h-7 w-7" />, 'Drive forward')}
        <div />
        {pad('left', <ChevronLeft className="h-7 w-7" />, 'Turn left')}
        <div className="flex items-center justify-center">
          <div className="h-8 w-8 rounded-full border border-white/15" />
        </div>
        {pad('right', <ChevronRight className="h-7 w-7" />, 'Turn right')}
        <div />
        {pad('down', <ChevronDown className="h-7 w-7" />, 'Drive back')}
        <div />
      </div>
      {!enabled ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rounded-full bg-background/80 px-3 py-1 text-sm text-muted-foreground">Link required</span>
        </div>
      ) : null}
    </div>
  );
}
