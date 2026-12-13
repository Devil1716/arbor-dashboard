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
    <section className="panel rounded-2xl px-3 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="micro">{mode === 'Manual' ? 'Drive' : mode}</h2>
        {mode === 'Manual' ? (
          <div role="radiogroup" aria-label="Drive scheme" className="grid grid-cols-3 rounded-full bg-[#090a0d] p-0.5">
            {SCHEMES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={scheme === item.id}
                onClick={() => setScheme(item.id)}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[10px] font-medium tracking-wide transition-[transform,opacity] duration-150',
                  scheme === item.id ? 'bg-[#181b22] text-white' : 'text-zinc-500',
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
        <p className="py-10 text-center text-sm text-zinc-400">Manual drive is locked while {mode} is active.</p>
      )}
    </section>
  );
}
