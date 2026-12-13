import { useState } from 'react';
import { cn } from '@/lib/utils';
import { useRobotStore } from '@/store/useRobotStore';
import { DPad } from '@/components/DPad';
import { Joystick } from '@/components/Joystick';
import { SlidePill } from '@/components/motion-ui';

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
    <section className="rounded-[20px] border border-white/[0.06] bg-[#1C1C1E] px-3 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="micro">{mode === 'Manual' ? 'Drive' : mode}</h2>
        {mode === 'Manual' ? (
          <div role="radiogroup" aria-label="Drive scheme" className="grid grid-cols-3 rounded-full bg-black p-0.5">
            {SCHEMES.map((item) => (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={scheme === item.id}
                onClick={() => setScheme(item.id)}
                className={cn(
                  'relative rounded-full px-2.5 py-1 text-[10px] font-medium tracking-wide',
                  scheme === item.id ? 'text-white' : 'text-[#8E8E93]',
                )}
              >
                {scheme === item.id ? <SlidePill id="drive-mode-pill" className="rounded-full bg-[#2C2C2E]" /> : null}
                <span className="relative">{item.label}</span>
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
