import React from 'react';
import { useRobotStore, type RobotMode } from '@/store/useRobotStore';
import { Joystick } from '@/components/Joystick';
import { DPad } from '@/components/DPad';
import { Loader2, Activity } from 'lucide-react';
import { wsService } from '@/lib/ws';

const LiveVideoPlayer: React.FC<{ url: string }> = ({ url }) => {
  const [errorCount, setErrorCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  
  const streamUrl = React.useMemo(() => {
    try {
      const u = new URL(url);
      u.searchParams.set('t', errorCount.toString());
      return u.toString();
    } catch {
      return `${url}?t=${errorCount}`;
    }
  }, [url, errorCount]);

  const handleVideoClick = (e: React.MouseEvent<HTMLImageElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 320);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 240);
    wsService.send({ type: 'track', x, y });
  };

  return (
    <>
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0d0f12] z-10 gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-xs text-muted-foreground font-bold uppercase tracking-widest">Connecting Stream</span>
        </div>
      )}
      <img 
        src={streamUrl} 
        alt="Live Telecast" 
        onClick={handleVideoClick}
        className="w-full h-full object-cover cursor-crosshair"
        style={{ opacity: loading ? 0 : 1 }}
        onLoad={() => setLoading(false)}
        onError={() => {
          setLoading(true);
          setTimeout(() => setErrorCount(c => c + 1), 2000);
        }}
      />
      {/* Targeting Controls overlay */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-3 z-20 w-full px-4 justify-center">
        <button 
          onClick={(e) => { e.stopPropagation(); wsService.send({ command: "LOCK_FACE" }); }}
          className="bg-black text-white border border-white/20 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-[0_4px_12px_rgba(0,0,0,0.8)] active:bg-white/10 transition-colors"
        >
          Auto Face Lock
        </button>
        <button 
          onClick={(e) => { e.stopPropagation(); wsService.send({ command: "UNLOCK_TARGET" }); }}
          className="bg-red-500 text-white border border-red-600 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest shadow-[0_4px_12px_rgba(239,68,68,0.4)] active:bg-red-600 transition-colors"
        >
          Unlock
        </button>
      </div>
    </>
  );
};

export const Dashboard: React.FC = () => {
  const { mode, setMode, videoUrl, cpuUsage, ramUsage, temperature, uptime, ultrasonics } = useRobotStore();
  const modes: RobotMode[] = ['Manual', 'Autonomous', 'GPS Follow', 'BLE Follow', 'Human Tracking'];
  const [controlType, setControlType] = React.useState<'Analog' | 'Digital'>('Analog');

  return (
    <div className="flex flex-col gap-4">
      {/* Video Stream Card */}
      <div className="bg-[#12141a] rounded-2xl overflow-hidden border border-white/5 shadow-lg mx-2">
        <div className="py-3 px-4 flex flex-row items-center justify-between border-b border-white/5 bg-[#0d0f12]">
          <h2 className="text-xs font-black uppercase tracking-widest flex items-center gap-2 text-white">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
            Live Feed
          </h2>
          <div className="text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded uppercase border border-primary/20">
            {mode}
          </div>
        </div>
        <div className="bg-black w-full aspect-video flex items-center justify-center relative">
          {!videoUrl ? (
            <div className="flex flex-col items-center gap-2 p-6 text-center">
              <span className="text-white font-bold tracking-widest text-sm uppercase">No Stream</span>
              <span className="text-[10px] text-muted-foreground uppercase">Configure in Settings</span>
            </div>
          ) : (
            <LiveVideoPlayer url={videoUrl} />
          )}
        </div>
      </div>

      {/* Operation Mode selector */}
      <div className="px-2">
        <h3 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2 px-2">Operation Mode</h3>
        <div className="flex overflow-x-auto pb-2 gap-2 snap-x hide-scrollbar px-2">
          {modes.map(m => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`snap-center shrink-0 px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                mode === m 
                  ? 'bg-primary text-black shadow-[0_4px_16px_rgba(14,165,233,0.3)]' 
                  : 'bg-[#12141a] text-muted-foreground border border-white/5 hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Manual Controls */}
      {mode === 'Manual' && (
        <div className="bg-[#12141a] rounded-2xl border border-white/5 mx-2 p-4 flex flex-col items-center">
          <div className="w-full flex justify-between items-center mb-6">
            <h3 className="text-[10px] font-black uppercase tracking-widest text-white flex items-center gap-2">
              <Activity className="w-3 h-3 text-primary" /> Controls
            </h3>
            <div className="flex bg-[#0d0f12] rounded p-1 border border-white/5">
              <button 
                onClick={() => setControlType('Analog')}
                className={`px-3 py-1 text-[10px] font-bold uppercase rounded transition-colors ${controlType === 'Analog' ? 'bg-white/10 text-white' : 'text-muted-foreground'}`}
              >
                Analog
              </button>
              <button 
                onClick={() => setControlType('Digital')}
                className={`px-3 py-1 text-[10px] font-bold uppercase rounded transition-colors ${controlType === 'Digital' ? 'bg-white/10 text-white' : 'text-muted-foreground'}`}
              >
                D-Pad
              </button>
            </div>
          </div>
          {controlType === 'Analog' ? <Joystick /> : <DPad />}
        </div>
      )}

      {/* Proximity Warning */}
      {Math.min(ultrasonics.front, ultrasonics.rear, ultrasonics.left, ultrasonics.right) < 25 && (
        <div className="mx-2 bg-red-500/10 border-l-2 border-red-500 rounded p-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
            <span className="text-[10px] font-black uppercase text-red-500 tracking-widest">Collision Warning</span>
          </div>
          <span className="text-xs font-mono font-bold text-red-400">{Math.min(ultrasonics.front, ultrasonics.rear, ultrasonics.left, ultrasonics.right)} cm</span>
        </div>
      )}

      {/* Telemetry Grid */}
      <div className="mx-2 mb-6 grid grid-cols-4 gap-2">
        <div className="bg-[#12141a] p-3 rounded-xl border border-white/5 flex flex-col items-center justify-center">
          <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest mb-1">CPU</span>
          <span className="text-sm font-black text-primary font-mono">{Math.round(cpuUsage)}%</span>
        </div>
        <div className="bg-[#12141a] p-3 rounded-xl border border-white/5 flex flex-col items-center justify-center">
          <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest mb-1">RAM</span>
          <span className="text-sm font-black text-primary font-mono">{Math.round(ramUsage)}%</span>
        </div>
        <div className="bg-[#12141a] p-3 rounded-xl border border-white/5 flex flex-col items-center justify-center">
          <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest mb-1">Temp</span>
          <span className={`text-sm font-black font-mono ${temperature > 70 ? 'text-red-500' : 'text-primary'}`}>{Math.round(temperature)}°</span>
        </div>
        <div className="bg-[#12141a] p-3 rounded-xl border border-white/5 flex flex-col items-center justify-center">
          <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest mb-1">Uptime</span>
          <span className="text-[10px] font-black text-white font-mono mt-1">{uptime}</span>
        </div>
      </div>
    </div>
  );
};
