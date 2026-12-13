import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useRobotStore } from '@/store/useRobotStore';
import { DPad } from '@/components/DPad';
import { Joystick } from '@/components/Joystick';

type Scheme = 'analog' | 'fine' | 'dpad';

const SCHEMES: { id: Scheme; label: string }[] = [
  { id: 'analog', label: 'Analog' },
  { id: 'fine', label: 'Fine' },
  { id: 'dpad', label: 'D-Pad' },
];

export function DriveControls() {
  const mode = useRobotStore((state) => state.mode);
  const [scheme, setScheme] = useState<Scheme>('analog');

  return (
    <section className="rounded-2xl border border-white/10 bg-card px-4 py-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium">{mode === 'Manual' ? 'Drive' : mode}</h2>
        {mode === 'Manual' ? (
          <div role="radiogroup" aria-label="Drive scheme" className="grid grid-cols-3 rounded-xl bg-background p-1">
            {SCHEMES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={scheme === item.id}
                onClick={() => setScheme(item.id)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition-[transform,opacity] duration-150',
                  scheme === item.id ? 'bg-[#2A2D31] text-foreground' : 'text-muted-foreground',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {mode === 'Manual' ? (
        scheme === 'dpad' ? <DPad /> : <Joystick gain={scheme === 'fine' ? 0.35 : 1} />
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Manual drive is locked while {mode} is active.
        </p>
      )}
    </section>
  );
}
