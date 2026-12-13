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
    <section data-testid="speed-card" className="panel rounded-2xl px-3.5 py-3.5">
      <div className="flex items-center justify-between">
        <h2 className="micro">Speed limit</h2>
        <span className="text-[11px] text-[#10b981]">{preset}</span>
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
      <div className="mt-1 flex justify-between px-0.5">
        {[0, 25, 50, 75, 100].map((tick) => (
          <span key={tick} className="h-1 w-px bg-white/25" />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between">
        <Press
          type="button"
          aria-label="Decrease speed"
          onClick={() => setMaxSpeed(maxSpeed - 5)}
          className="raised flex h-9 w-9 items-center justify-center rounded-full"
        >
          <Minus className="h-4 w-4" />
        </Press>
        <div className="num text-[32px] font-semibold leading-none tracking-tight">{maxSpeed}%</div>
        <Press
          type="button"
          aria-label="Increase speed"
          onClick={() => setMaxSpeed(maxSpeed + 5)}
          className="raised flex h-9 w-9 items-center justify-center rounded-full"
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
                'relative overflow-hidden rounded-full px-1 py-1.5 text-[10px] font-medium tracking-wide',
                active ? 'text-white' : 'raised text-zinc-400',
              )}
            >
              {active ? <SlidePill id="speed-preset-pill" className="rounded-full border border-[#10b981]/60 bg-[#10b981]/15" /> : null}
              <span className="relative">{item.id} {item.value}%</span>
            </Press>
          );
        })}
      </div>
    </section>
  );
}
