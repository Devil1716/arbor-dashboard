import { Minus, Plus } from 'lucide-react';
import { speedPreset } from '@/lib/drive';
import { cn } from '@/lib/utils';
import { useRobotStore } from '@/store/useRobotStore';
import { Slider } from '@/components/ui/slider';
import { Press, SlidePill } from '@/components/motion-ui';

const PRESETS = [
  { id: 'Crawl', value: 35 },
  { id: 'Cruise', value: 70 },
  { id: 'Sport', value: 100 },
] as const;

export function SpeedCard() {
  const maxSpeed = useRobotStore((state) => state.maxSpeed);
  const setMaxSpeed = useRobotStore((state) => state.setMaxSpeed);
  const preset = speedPreset(maxSpeed);

  return (
    <section data-testid="speed-card" className="rounded-[20px] border border-white/[0.06] bg-[#1C1C1E] px-4 py-4">
      <div className="flex items-end justify-between">
        <h2 className="micro">Speed limit</h2>
        <span className="num text-[40px] font-semibold leading-none tracking-tight">{maxSpeed}%</span>
      </div>
      <div className="mt-4">
        <Slider
          min={10}
          max={100}
          step={1}
          value={[maxSpeed]}
          onValueChange={(value) => {
            const next = value[0];
            if (next != null) setMaxSpeed(next);
          }}
          aria-label="Speed limit"
        />
      </div>
      <div className="mt-2 flex justify-between px-1">
        {Array.from({ length: 11 }, (_, index) => (
          <span key={index} className={cn('w-px bg-white/25', index % 5 === 0 ? 'h-2' : 'h-1')} />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <Press
          type="button"
          aria-label="Decrease speed"
          onClick={() => setMaxSpeed(maxSpeed - 5)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2C2C2E] text-white"
        >
          <Minus className="h-4 w-4" />
        </Press>
        <span className="text-[11px] tracking-[0.1em] text-[#8E8E93]">{preset}</span>
        <Press
          type="button"
          aria-label="Increase speed"
          onClick={() => setMaxSpeed(maxSpeed + 5)}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2C2C2E] text-white"
        >
          <Plus className="h-4 w-4" />
        </Press>
      </div>
      <div className="mt-3 grid grid-cols-3 rounded-xl bg-black p-1">
        {PRESETS.map((item) => {
          const active = preset === item.id;
          return (
            <Press
              key={item.id}
              type="button"
              onClick={() => setMaxSpeed(item.value)}
              className={cn(
                'relative overflow-hidden rounded-lg px-1 py-1.5 text-[11px] font-medium',
                active ? 'text-white' : 'text-[#8E8E93]',
              )}
            >
              {active ? <SlidePill id="speed-preset-pill" className="rounded-lg bg-[#2C2C2E]" /> : null}
              <span className="relative">{item.id} {item.value}%</span>
            </Press>
          );
        })}
      </div>
    </section>
  );
}
