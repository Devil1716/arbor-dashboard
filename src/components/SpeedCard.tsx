import { Minus, Plus } from 'lucide-react';
import { speedPreset } from '@/lib/drive';
import { cn } from '@/lib/utils';
import { useRobotStore } from '@/store/useRobotStore';
import { Slider } from '@/components/ui/slider';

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
    <section data-testid="speed-card" className="panel rounded-2xl px-3.5 py-3.5">
      <div className="flex items-center justify-between">
        <h2 className="micro">Speed limit</h2>
        <span className="text-[11px] text-[#10b981]">{preset}</span>
      </div>
      <div className="mt-3">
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
        <button
          type="button"
          aria-label="Decrease speed"
          onClick={() => setMaxSpeed(maxSpeed - 5)}
          className="raised flex h-9 w-9 items-center justify-center rounded-full transition-[transform,opacity] duration-150 active:scale-95"
        >
          <Minus className="h-4 w-4" />
        </button>
        <div className="num text-[28px] font-semibold leading-none tracking-tight">{maxSpeed}%</div>
        <button
          type="button"
          aria-label="Increase speed"
          onClick={() => setMaxSpeed(maxSpeed + 5)}
          className="raised flex h-9 w-9 items-center justify-center rounded-full transition-[transform,opacity] duration-150 active:scale-95"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {PRESETS.map((item) => {
          const active = maxSpeed === item.value;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setMaxSpeed(item.value)}
              className={cn(
                'rounded-full px-1 py-1.5 text-[10px] font-medium tracking-wide transition-[transform,opacity] duration-150 active:scale-95',
                active ? 'border border-[#10b981]/55 bg-[#10b981]/12 text-white' : 'raised text-zinc-400',
              )}
            >
              {item.id} {item.value}%
            </button>
          );
        })}
      </div>
    </section>
  );
}
