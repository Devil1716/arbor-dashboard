import React from 'react';
import { useRobotStore, type RobotMode } from '@/store/useRobotStore';
import { Joystick } from '@/components/Joystick';
import { DPad } from '@/components/DPad';
import { UltrasonicRadar } from '@/components/UltrasonicRadar';
import { ImuHorizon } from '@/components/ImuHorizon';
import { DemoFeed } from '@/components/DemoFeed';
import { Loader2, Activity, VideoOff, RefreshCw } from 'lucide-react';
import { wsService } from '@/lib/ws';
import { cn, isDemoVideoUrl } from '@/lib/utils';

const GpsFollowMap = React.lazy(() =>
  import('@/components/GpsFollowMap').then((mod) => ({ default: mod.GpsFollowMap })),
);

const LiveVideoPlayer: React.FC<{ url: string }> = ({ url }) => {
  const [errorCount, setErrorCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [failed, setFailed] = React.useState(false);
  const [live, setLive] = React.useState(false);
  const demo = isDemoVideoUrl(url);

  const streamUrl = React.useMemo(() => {
    if (demo) return url;
    try {
      const u = new URL(url);
      u.searchParams.set('t', errorCount.toString());
      return u.toString();
    } catch {
      return `${url}?t=${errorCount}`;
    }
  }, [url, errorCount, demo]);

  const handleVideoClick = (e: React.MouseEvent<HTMLImageElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 320);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 240);
    wsService.send({ type: 'track', x, y });
  };

  if (demo) {
    return (
      <>
        <DemoFeed />
        <VideoHud live={false} demo />
      </>
    );
  }

  return (
    <>
      {loading && !failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b0e13] z-10 gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-xs text-muted-foreground font-semibold uppercase tracking-widest">Connecting stream</span>
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b0e13] z-10 gap-3 px-6 text-center">
          <VideoOff className="w-8 h-8 text-muted-foreground" />
          <span className="text-sm font-semibold text-foreground">Camera unreachable</span>
          <span className="text-xs text-muted-foreground">The video endpoint did not respond.</span>
          <button
            type="button"
            className="min-h-11 px-4 rounded-xl bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider pressable inline-flex items-center gap-2"
            onClick={() => {
              setFailed(false);
              setLoading(true);
              setErrorCount((c) => c + 1);
            }}
          >
            <RefreshCw className="w-4 h-4" /> Retry
          </button>
        </div>
      )}
      <img 
        src={streamUrl} 
        alt="Live telecast" 
        onClick={handleVideoClick}
        className="w-full h-full object-cover cursor-crosshair"
        style={{ opacity: loading || failed ? 0 : 1 }}
        onLoad={() => {
          setLoading(false);
          setFailed(false);
          setLive(true);
        }}
        onError={() => {
          setLive(false);
          setLoading(false);
          setFailed(true);
          setTimeout(() => setErrorCount(c => c + 1), 2500);
        }}
      />
      {!failed && <VideoHud live={live && !loading} demo={false} />}
    </>
  );
};

const FeedBadge: React.FC<{ live: boolean; demo: boolean }> = ({ live, demo }) => (
  <span className={cn(
    "inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wider border pointer-events-none",
    demo && "bg-black/70 text-warning border-warning/40",
    live && !demo && "bg-black/70 text-red-300 border-danger/40",
    !live && !demo && "bg-black/60 text-muted-foreground border-white/10",
  )}>
    <span className={cn("h-1.5 w-1.5 rounded-full", demo ? "bg-warning" : live ? "bg-red-500 animate-pulse" : "bg-zinc-500")} />
    {demo ? 'Demo' : live ? 'Live' : 'No signal'}
  </span>
);

const VideoStatusChips: React.FC<{ live: boolean; demo: boolean }> = ({ live, demo }) => {
  const { battery, temperature, wifiStrength, mode, motors, connected, demoMode } = useRobotStore();
  const active = connected || demoMode;
  const chip = "inline-flex items-center gap-1 rounded-full bg-black/65 border border-white/15 px-2 h-7 text-[11px] font-medium text-white backdrop-blur-sm type-mono";
  return (
    <div className="absolute top-3 left-3 right-3 z-20 flex items-start justify-between gap-2 pointer-events-none">
      <div className="flex flex-wrap items-center gap-1.5">
        <FeedBadge live={live} demo={demo} />
        {active && (
          <>
            <span className={chip} title="Battery">{Math.round(battery)}%</span>
            <span className={chip} title="Temperature">{Math.round(temperature)}°C</span>
            <span className={cn(chip, "hidden sm:inline-flex")} title="Link">{wifiStrength}</span>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 justify-end">
        <span className={cn(chip, "uppercase tracking-wide")}>{mode}</span>
        {active && (
          <span className={cn(chip, "hidden md:inline-flex")} title="Motors">
            L{Math.round(motors.left)} R{Math.round(motors.right)}
          </span>
        )}
      </div>
    </div>
  );
};

const VideoHud: React.FC<{ live: boolean; demo: boolean }> = ({ live, demo }) => {
  const mode = useRobotStore((state) => state.mode);
  return (
  <>
    <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/55 to-transparent z-10" />
    <VideoStatusChips live={live} demo={demo} />
    {mode === 'Human Tracking' && (
    <div className="absolute bottom-3 left-0 right-0 z-20 flex items-center justify-center gap-3 px-4">
      <button 
        type="button"
        onClick={(e) => { e.stopPropagation(); wsService.send({ command: "LOCK_FACE" }); }}
        className="min-h-11 bg-black/80 text-white border border-white/20 px-4 rounded-xl text-[11px] font-bold uppercase tracking-widest pressable"
      >
        Auto Face Lock
      </button>
      <button 
        type="button"
        onClick={(e) => { e.stopPropagation(); wsService.send({ command: "UNLOCK_TARGET" }); }}
        className="min-h-11 bg-red-500 text-white border border-red-400/60 px-4 rounded-xl text-[11px] font-bold uppercase tracking-wider pressable"
      >
        Unlock
      </button>
    </div>
    )}
  </>
  );
};

function Metric({ label, value, alert = false }: { label: string; value: string; alert?: boolean }) {
  return (
    <div className="glass-panel-heavy p-3 rounded-xl flex flex-col justify-center min-h-[76px] px-4">
      <span className="text-[11px] font-medium text-muted-foreground mb-1">{label}</span>
      <span className={cn("text-xl font-semibold font-mono tracking-tight", alert ? "text-danger" : "text-foreground")}>{value}</span>
    </div>
  );
}

export const Dashboard: React.FC = () => {
  const {
    mode, setMode, videoUrl, cpuUsage, ramUsage, temperature, uptime, ultrasonics,
    imu, motors, ros2Agents, connected, demoMode, startDemoMode, robotLocation, phoneLocation,
  } = useRobotStore();
  const modes: RobotMode[] = ['Manual', 'Autonomous', 'GPS Follow', 'BLE Follow', 'Human Tracking'];
  const [controlType, setControlType] = React.useState<'Analog' | 'Digital'>('Analog');
  const liveSensors = connected || demoMode;
  const distances = [ultrasonics.front, ultrasonics.rear, ultrasonics.left, ultrasonics.right];
  const closest = Math.min(...distances);
  const showCollision = liveSensors && closest > 0 && closest < 25;

  return (
    <div className="flex flex-col gap-4 xl:grid xl:grid-cols-12 xl:gap-5 xl:items-start max-w-7xl mx-auto">
      <section className="xl:col-span-7 2xl:col-span-8">
        <div className="bg-black rounded-2xl overflow-hidden border border-white/10 shadow-lg">
          <div className="bg-black w-full aspect-video max-h-[36vh] xl:max-h-none xl:aspect-auto xl:min-h-[380px] xl:h-[min(52vh,520px)] flex items-center justify-center relative">
            {!videoUrl ? (
              <div className="flex flex-col items-center gap-3 p-6 text-center">
                <VideoOff className="w-8 h-8 text-muted-foreground" />
                <span className="text-foreground font-bold tracking-widest text-sm uppercase">No camera feed</span>
                <span className="text-xs text-muted-foreground max-w-xs">Connect the robot in Settings, or start demo mode to explore the console.</span>
                <button
                  type="button"
                  onClick={startDemoMode}
                  className="min-h-11 px-4 rounded-xl bg-amber-400 text-zinc-950 text-xs font-bold uppercase tracking-wider pressable"
                >
                  Start demo
                </button>
              </div>
            ) : (
              <LiveVideoPlayer url={videoUrl} />
            )}
          </div>
        </div>
      </section>

      <aside className="xl:col-span-5 2xl:col-span-4 flex flex-col gap-4">
        <div>
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 px-1">Operation mode</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 gap-2">
            {modes.map(m => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  "min-h-11 px-3 rounded-xl text-[11px] font-bold uppercase tracking-wider transition-all pressable border",
                  mode === m
                    ? 'bg-primary text-primary-foreground border-primary shadow-[0_4px_16px_rgba(0,212,230,0.28)]'
                    : 'bg-[#0c1016] text-muted-foreground border-white/10 hover:text-foreground hover:border-white/20',
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {showCollision && (
          <div className="bg-danger/10 border border-danger/40 rounded-xl p-3 flex items-center justify-between min-h-11">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-danger rounded-full animate-pulse" />
              <span className="text-xs font-bold uppercase text-red-300 tracking-widest">Collision warning</span>
            </div>
            <span className="text-sm font-mono font-bold text-red-300">{closest} cm</span>
          </div>
        )}

        {mode === 'Manual' && (
          <div className="bg-[#0c1016] rounded-2xl border border-white/10 p-4 flex flex-col items-center">
            <div className="w-full flex justify-between items-center mb-5 gap-3">
              <h3 className="text-[10px] font-bold uppercase tracking-widest text-foreground flex items-center gap-2">
                <Activity className="w-3.5 h-3.5 text-primary" /> Drive
              </h3>
              <div className="flex bg-[#090c11] rounded-xl p-1 border border-white/10">
                <button
                  type="button"
                  onClick={() => setControlType('Analog')}
                  className={cn("min-h-11 px-3 text-[11px] font-bold uppercase rounded-lg transition-colors", controlType === 'Analog' ? 'bg-white/10 text-foreground' : 'text-muted-foreground')}
                >
                  Analog
                </button>
                <button
                  type="button"
                  onClick={() => setControlType('Digital')}
                  className={cn("min-h-11 px-3 text-[11px] font-bold uppercase rounded-lg transition-colors", controlType === 'Digital' ? 'bg-white/10 text-foreground' : 'text-muted-foreground')}
                >
                  D-Pad
                </button>
              </div>
            </div>
            {controlType === 'Analog' ? <Joystick /> : <DPad />}
            <p className="mt-4 text-[11px] text-muted-foreground type-mono">
              Motors L {liveSensors ? Math.round(motors.left) : '—'} · R {liveSensors ? Math.round(motors.right) : '—'}
            </p>
          </div>
        )}

        {mode === 'GPS Follow' && (
          <React.Suspense fallback={<div className="h-56 sm:h-64 rounded-2xl border border-white/10 bg-black animate-pulse" />}>
            <GpsFollowMap robotLocation={robotLocation} phoneLocation={phoneLocation} />
          </React.Suspense>
        )}

        {mode !== 'Manual' && mode !== 'GPS Follow' && (
          <div className="bg-[#0c1016] rounded-2xl border border-white/10 p-4 text-sm text-muted-foreground">
            {mode === 'Autonomous' && 'The navigator and hazard agents are steering. Watch the live feed and keep Stop in reach.'}
            {mode === 'BLE Follow' && 'The robot is following the paired Bluetooth target.'}
            {mode === 'Human Tracking' && 'Tap the camera to set a track point, or use Auto Face Lock.'}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#0c1016] rounded-2xl border border-white/10 p-3 flex flex-col items-center">
            <h3 className="self-start text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Proximity</h3>
            <UltrasonicRadar ultrasonics={ultrasonics} enabled={liveSensors} />
          </div>
          <div className="bg-[#0c1016] rounded-2xl border border-white/10 p-3 flex flex-col items-center">
            <h3 className="self-start text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Attitude</h3>
            <ImuHorizon imu={imu} enabled={liveSensors} />
          </div>
        </div>

        <div className="bg-[#0c1016] rounded-2xl border border-white/10 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">ROS2 agents</h3>
            <span className="text-[11px] font-semibold text-primary">{liveSensors ? ros2Agents.activeWinner : '—'}</span>
          </div>
          {([
            ['Navigator', ros2Agents.navigator],
            ['Hazard', ros2Agents.hazard],
            ['Social', ros2Agents.social],
          ] as const).map(([label, value]) => (
            <div key={label} className="mb-2 last:mb-0">
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-muted-foreground">{label}</span>
                <span className="font-mono text-foreground">{liveSensors ? value.toFixed(2) : '—'}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: liveSensors ? `${Math.max(0, Math.min(100, value * 100))}%` : '0%' }} />
              </div>
            </div>
          ))}
        </div>
      </aside>

      <section className="xl:col-span-12 grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
        <Metric label="CPU" value={liveSensors ? `${Math.round(cpuUsage)}%` : '—'} />
        <Metric label="RAM" value={liveSensors ? `${Math.round(ramUsage)}%` : '—'} />
        <Metric label="Temp" value={liveSensors ? `${Math.round(temperature)}°` : '—'} alert={liveSensors && temperature > 70} />
        <Metric label="Uptime" value={liveSensors ? uptime : '—'} />
      </section>
    </div>
  );
};
