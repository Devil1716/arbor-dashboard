import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useRobotStore, type RobotMode } from '@/store/useRobotStore';
import { Joystick } from '@/components/Joystick';
import { DPad } from '@/components/DPad';
import { Slider } from '@/components/ui/slider';
import { Wifi, Loader2 } from 'lucide-react';

import { wsService } from '@/lib/ws';

const LiveVideoPlayer: React.FC<{ url: string }> = ({ url }) => {
  const [errorCount, setErrorCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  
  // Append a timestamp to force the browser to bypass cache if it reconnects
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
    // Normalize and scale to 320x240 resolution for the robot's vision system
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 320);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 240);
    
    console.log(`Tracking target at x:${x} y:${y} (320x240 scale)`);
    // Wait, let's keep type 'track' but include the coordinates
    wsService.send({ type: 'track', x, y });
  };

  return (
    <>
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-10 gap-2">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-xs text-muted-foreground font-medium">Connecting...</span>
        </div>
      )}
      <img 
        src={streamUrl} 
        alt="Live Telecast" 
        onClick={handleVideoClick}
        className="w-full h-full object-cover transition-opacity duration-300 cursor-crosshair"
        style={{ opacity: loading ? 0 : 1 }}
        onLoad={() => setLoading(false)}
        onError={() => {
          setLoading(true);
          // Wait 2 seconds before trying to reconnect
          setTimeout(() => setErrorCount(c => c + 1), 2000);
        }}
      />
      <div className="absolute inset-0 border-2 border-primary/20 pointer-events-none rounded-b-md" />
      
      {/* HUD Targeting Controls */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20 w-full px-4 justify-center">
        <button 
          onClick={(e) => { e.stopPropagation(); wsService.send({ command: "LOCK_FACE" }); }}
          className="bg-black/60 hover:bg-black/80 backdrop-blur-md text-white border border-white/20 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-lg flex-1 max-w-[120px] transition-colors"
        >
          Auto Face Lock
        </button>
        <button 
          onClick={(e) => { e.stopPropagation(); wsService.send({ command: "UNLOCK_TARGET" }); }}
          className="bg-red-500/60 hover:bg-red-500/80 backdrop-blur-md text-white border border-red-400/50 px-3 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider shadow-lg flex-1 max-w-[120px] transition-colors"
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
      <Card className="shadow-none">
        <CardHeader className="py-3 px-4 flex flex-row items-center justify-between border-b border-white/5">
          <CardTitle className="text-sm flex items-center gap-2">
            <Wifi className="w-4 h-4 text-primary" /> Live Telecast
          </CardTitle>
          {videoUrl && (
            <div className="flex gap-2">
              <Badge variant="outline" className="text-primary border-primary/50 text-[10px] bg-primary/10">LIVE</Badge>
            </div>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <div className="bg-black/40 w-full aspect-video flex items-center justify-center relative overflow-hidden rounded-b-2xl">
            {!videoUrl ? (
              <div className="flex flex-col items-center gap-4 p-6 w-full text-center">
                <h3 className="font-bold text-white mb-1">No Video Stream Configured</h3>
                <p className="text-xs text-white/60">Please configure the connection URLs in the Settings tab.</p>
              </div>
            ) : (
              <LiveVideoPlayer url={videoUrl} />
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="py-3 px-4">
          <CardTitle className="text-sm">Operation Mode</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="grid grid-cols-2 gap-2">
            {modes.map(m => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={`p-2 rounded-xl border text-xs font-semibold transition-all duration-300 ${
                  mode === m 
                    ? 'bg-primary/10 text-primary border-primary/30 shadow-[inset_0_1px_4px_rgba(255,255,255,0.1)]' 
                    : 'bg-white/5 text-muted-foreground border-white/5 hover:bg-white/10 hover:text-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {mode === 'Manual' && (
        <Card>
          <CardHeader className="py-3 px-4 flex flex-row items-center justify-between">
            <CardTitle className="text-sm">Manual Control</CardTitle>
            <div className="flex bg-white/5 rounded-lg p-1">
              <button 
                onClick={() => setControlType('Analog')}
                className={`px-3 py-1 text-xs rounded-md transition-colors ${controlType === 'Analog' ? 'bg-white/10 font-bold text-white' : 'text-muted-foreground'}`}
              >
                Analog
              </button>
              <button 
                onClick={() => setControlType('Digital')}
                className={`px-3 py-1 text-xs rounded-md transition-colors ${controlType === 'Digital' ? 'bg-white/10 font-bold text-white' : 'text-muted-foreground'}`}
              >
                D-Pad
              </button>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4 flex flex-col items-center gap-6">
            {controlType === 'Analog' ? <Joystick /> : <DPad />}
            
            <div className="w-full max-w-xs space-y-2 mt-4">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Speed</span>
                <span>50%</span>
              </div>
              <Slider defaultValue={[50]} max={100} step={1} className="w-full" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Proximity Warning */}
      {Math.min(ultrasonics.front, ultrasonics.rear, ultrasonics.left, ultrasonics.right) < 25 && (
        <div className="bg-red-500/20 border border-red-500/50 text-red-100 rounded-xl p-3 flex items-center justify-between shadow-[inset_0_0_12px_rgba(239,68,68,0.2)] animate-pulse">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-red-500 rounded-full" />
            <span className="text-xs font-bold uppercase tracking-wider">Proximity Alert</span>
          </div>
          <span className="text-xs font-mono">{Math.min(ultrasonics.front, ultrasonics.rear, ultrasonics.left, ultrasonics.right)} cm</span>
        </div>
      )}

      {/* Mini System Telemetry */}
      <Card>
        <CardContent className="p-4 grid grid-cols-4 gap-2 divide-x divide-white/10 text-center">
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground uppercase tracking-widest">CPU</span>
            <span className="text-xs font-bold">{Math.round(cpuUsage)}%</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground uppercase tracking-widest">RAM</span>
            <span className="text-xs font-bold">{Math.round(ramUsage)}%</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground uppercase tracking-widest">Temp</span>
            <span className="text-xs font-bold">{Math.round(temperature)}°C</span>
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] text-muted-foreground uppercase tracking-widest">Uptime</span>
            <span className="text-xs font-mono">{uptime}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
