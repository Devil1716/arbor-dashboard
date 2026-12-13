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
    <section data-testid="speed-card" className="rounded-[22px] bg-[#141416] px-4 py-4">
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
      <div className="mt-3 flex items-center justify-between">
        <Press
          type="button"
          aria-label="Decrease speed"
          onClick={() => setMaxSpeed(maxSpeed - 5)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1E1E22] text-white"
        >
          <Minus className="h-4 w-4" />
        </Press>
        <span className="text-[11px] tracking-[0.1em] text-[#8E8E93]">{preset}</span>
        <Press
          type="button"
          aria-label="Increase speed"
          onClick={() => setMaxSpeed(maxSpeed + 5)}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1E1E22] text-white"
        >
          <Plus className="h-4 w-4" />
        </Press>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {PRESETS.map((item) => {
          const active = preset === item.id;
          return (
            <Press
              key={item.id}
              type="button"
              onClick={() => setMaxSpeed(item.value)}
              className={cn(
                'relative overflow-hidden rounded-xl px-1 py-2 text-[11px] font-medium',
                active ? 'text-black' : 'bg-[#1E1E22] text-[#8E8E93]',
              )}
            >
              {active ? <SlidePill id="speed-preset-pill" className="rounded-xl bg-white" /> : null}
              <span className="relative">{item.id} {item.value}%</span>
            </Press>
          );
        })}
      </div>
    </section>
  );
}
