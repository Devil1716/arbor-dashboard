import { useEffect, useRef } from 'react';
import { differentialDrive } from '@/lib/drive';
import { isTypingTarget } from '@/lib/dom';
import { wsService } from '@/lib/ws';
import { useRobotStore } from '@/store/useRobotStore';

const MAX_TRAVEL = 72;

export function Joystick({ gain = 1 }: { gain?: number }) {
  const enabled = useRobotStore((state) => state.phase === 'connected' && !state.emergencyStop);
  const maxSpeed = useRobotStore((state) => state.maxSpeed);
  const containerRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef<HTMLDivElement>(null);
  const enabledRef = useRef(enabled);
  const speedRef = useRef(maxSpeed);
  const gainRef = useRef(gain);
  const dragging = useRef(false);
  useEffect(() => {
    enabledRef.current = enabled;
    speedRef.current = maxSpeed;
    gainRef.current = gain;
  });

  const send = (nx: number, ny: number) => {
    if (!enabledRef.current) return;
    const command = differentialDrive(nx, ny, speedRef.current, gainRef.current);
    wsService.send(command);
  };

  const place = (x: number, y: number, snap: boolean) => {
    const stick = stickRef.current;
    if (!stick) return;
    stick.classList.toggle('stick-snap', snap);
    stick.style.transform = `translate3d(${x - 28}px, ${y - 28}px, 0)`;
  };

  const fromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(dx, dy) || 1;
    const clamped = Math.min(distance, MAX_TRAVEL);
    const x = (dx / distance) * clamped;
    const y = (dy / distance) * clamped;
    place(x, y, false);
    send(x / MAX_TRAVEL, -(y / MAX_TRAVEL));
  };

  useEffect(() => {
    if (!enabled && dragging.current) {
      dragging.current = false;
      place(0, 0, true);
      wsService.send({ left: 0, right: 0 });
    }
  }, [enabled]);

  useEffect(() => {
    const pressed = new Set<string>();
    const publish = () => {
      let nx = 0;
      let ny = 0;
      if (pressed.has('ArrowUp')) ny += 1;
      if (pressed.has('ArrowDown')) ny -= 1;
      if (pressed.has('ArrowLeft')) nx -= 1;
      if (pressed.has('ArrowRight')) nx += 1;
      if (nx !== 0 && ny !== 0) {
        nx *= 0.707;
        ny *= 0.707;
      }
      place(nx * MAX_TRAVEL, -ny * MAX_TRAVEL, pressed.size === 0);
      send(nx, ny);
    };
    const down = (event: KeyboardEvent) => {
      if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      if (isTypingTarget(event.target) || !enabledRef.current) return;
      event.preventDefault();
      pressed.add(event.key);
      publish();
    };
    const up = (event: KeyboardEvent) => {
      if (!pressed.delete(event.key)) return;
      publish();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      if (pressed.size > 0) wsService.send({ left: 0, right: 0 });
    };
  }, []);

  return (
    <div className="relative mx-auto w-52">
      <div
        ref={containerRef}
        role="slider"
        aria-label="Analog drive"
        aria-disabled={!enabled}
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={0}
        className="relative flex h-52 w-52 touch-none items-center justify-center rounded-full border border-white/10 bg-[#141618]"
        onPointerDown={(event) => {
          if (!enabledRef.current) return;
          dragging.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
          fromPointer(event);
        }}
        onPointerMove={(event) => {
          if (!dragging.current) return;
          fromPointer(event);
        }}
        onPointerUp={(event) => {
          dragging.current = false;
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
          place(0, 0, true);
          send(0, 0);
        }}
        onContextMenu={(event) => event.preventDefault()}
      >
        <div className="pointer-events-none absolute inset-8 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute left-1/2 top-4 h-[calc(100%-2rem)] w-px -translate-x-1/2 bg-white/10" />
        <div className="pointer-events-none absolute top-1/2 left-4 h-px w-[calc(100%-2rem)] -translate-y-1/2 bg-white/10" />
        <div
          ref={stickRef}
          className="stick-snap absolute left-1/2 top-1/2 h-14 w-14 rounded-full border border-white/15 bg-[#2A2D31]"
          style={{ transform: 'translate3d(-28px, -28px, 0)' }}
        />
        {!enabled ? (
          <div className="absolute inset-0 flex items-center justify-center rounded-full bg-[#141618]/80">
            <span className="text-sm text-muted-foreground">Link required</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
