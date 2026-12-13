import { useEffect, useRef } from 'react';
import { differentialDrive } from '@/lib/drive';
import { isTypingTarget } from '@/lib/dom';
import { wsService } from '@/lib/ws';
import { useRobotStore } from '@/store/useRobotStore';

const MAX_TRAVEL = 68;

export function Joystick({ gain = 1 }: { gain?: number }) {
  const enabled = useRobotStore((state) => state.phase === 'connected' && !state.emergencyStop);
  const maxSpeed = useRobotStore((state) => state.maxSpeed);
  const containerRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef<HTMLDivElement>(null);
  const readoutRef = useRef<HTMLParagraphElement>(null);
  const enabledRef = useRef(enabled);
  const speedRef = useRef(maxSpeed);
  const gainRef = useRef(gain);
  const dragging = useRef(false);
  const publishRef = useRef<(nx: number, ny: number, x: number, y: number, snap: boolean) => void>(() => {});
  useEffect(() => {
    enabledRef.current = enabled;
    speedRef.current = maxSpeed;
    gainRef.current = gain;
  });

  const note = (nx: number, ny: number) => {
    const readout = readoutRef.current;
    if (!readout) return;
    readout.textContent = `THROTTLE ${Math.round(ny * 100)}  ·  STEER ${Math.round(nx * 100)}`;
  };

  const send = (nx: number, ny: number) => {
    note(nx, ny);
    if (!enabledRef.current) return;
    wsService.send(differentialDrive(nx, ny, speedRef.current, gainRef.current));
  };

  const place = (x: number, y: number, snap: boolean) => {
    const stick = stickRef.current;
    if (!stick) return;
    stick.classList.toggle('stick-snap', snap);
    stick.style.transform = `translate3d(${x - 28}px, ${y - 28}px, 0)`;
  };

  useEffect(() => {
    publishRef.current = (nx, ny, x, y, snap) => {
      place(x, y, snap);
      send(nx, ny);
    };
  });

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
      note(0, 0);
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
      publishRef.current(nx, ny, nx * MAX_TRAVEL, -ny * MAX_TRAVEL, pressed.size === 0);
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
    <div className="mx-auto w-full max-w-[15rem]">
      <div
        ref={containerRef}
        role="slider"
        aria-label="Analog drive"
        aria-disabled={!enabled}
        aria-valuemin={-100}
        aria-valuemax={100}
        aria-valuenow={0}
        className="relative mx-auto flex h-52 w-52 touch-none items-center justify-center"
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
        <svg viewBox="0 0 208 208" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          <circle cx="104" cy="104" r="98" fill="#12141a" stroke="rgba(255,255,255,0.14)" />
          <circle cx="104" cy="104" r="66" fill="none" stroke="rgba(255,255,255,0.12)" />
          <circle cx="104" cy="104" r="34" fill="none" stroke="rgba(255,255,255,0.12)" />
          <path d="M104 8v14M104 186v14M8 104h14M186 104h14" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" />
          <path d="M104 28l-5 8h10zM104 180l-5-8h10zM28 104l8-5v10zM180 104l-8-5v10z" fill="rgba(255,255,255,0.28)" />
        </svg>
        <div
          ref={stickRef}
          className="stick-snap absolute left-1/2 top-1/2 h-14 w-14 rounded-full border border-white/45 bg-[#1a1d24]"
          style={{ transform: 'translate3d(-28px, -28px, 0)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)' }}
        >
          <div className="absolute inset-[7px] rounded-full border border-white/25" />
        </div>
        {!enabled ? (
          <div className="absolute inset-3 flex items-center justify-center rounded-full bg-[#090a0d]/75">
            <span className="text-sm text-zinc-400">Link required</span>
          </div>
        ) : null}
      </div>
      <p ref={readoutRef} className="num mt-2 text-center text-[10px] tracking-[0.14em] text-zinc-400">
        THROTTLE 0  ·  STEER 0
      </p>
    </div>
  );
}
