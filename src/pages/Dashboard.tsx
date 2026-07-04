import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useRobotStore, type RobotMode } from '@/store/useRobotStore';
import { Joystick } from '@/components/Joystick';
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
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    
    // Optional: show some visual feedback here
    console.log(`Tracking target at x:${x.toFixed(2)} y:${y.toFixed(2)}`);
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
    </>
  );
};

export const Dashboard: React.FC = () => {
  const { mode, setMode, videoUrl } = useRobotStore();
  const modes: RobotMode[] = ['Manual', 'Autonomous', 'GPS Follow', 'BLE Follow', 'Human Tracking'];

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
          <CardHeader className="py-3 px-4">
            <CardTitle className="text-sm">Manual Control</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 flex flex-col items-center gap-6">
            <Joystick />
            <div className="w-full max-w-xs space-y-2">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Speed</span>
                <span>50%</span>
              </div>
              <Slider defaultValue={[50]} max={100} step={1} className="w-full" />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
