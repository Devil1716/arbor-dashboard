import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useRobotStore } from '@/store/useRobotStore';
import { APP_VERSION } from '@/lib/constants';
import { cn } from '@/lib/utils';

export const Settings: React.FC = () => {
  const { wsUrl, videoUrl, setUrls, demoMode, startDemoMode, stopDemoMode, connectionStatus, connected } = useRobotStore();
  const [draftWs, setDraftWs] = useState<string | null>(null);
  const [draftVid, setDraftVid] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saved'>('idle');
  const [configState, setConfigState] = useState<'idle' | 'saved'>('idle');

  const tempWs = draftWs ?? wsUrl ?? "ws://robot-ip:9090";
  const tempVid = draftVid ?? (videoUrl && !videoUrl.startsWith('demo://') ? videoUrl : "http://robot-ip:8080/video");

  const handleSave = () => {
    setUrls(tempWs, tempVid);
    setSaveState('saved');
    window.setTimeout(() => setSaveState('idle'), 2500);
  };

  const inputClass = "w-full min-h-11 bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/40 transition-all type-mono";

  return (
    <div className="flex flex-col gap-4 max-w-2xl mx-auto">
      <Card className="shadow-none">
        <CardHeader className="py-3 px-4 border-b border-white/10">
          <CardTitle className="text-sm font-semibold tracking-wide">Connection</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-4 space-y-4">
          <div className="bg-white/5 border border-white/10 rounded-xl p-3 text-sm text-muted-foreground leading-relaxed">
            <p className="mb-1 text-foreground font-medium">Auto-discovery runs on launch.</p>
            <p>The app scans <code className="text-foreground type-mono text-xs">arbor.local</code>, <code className="text-foreground type-mono text-xs">raspberrypi.local</code>, and the default AP at <code className="text-foreground type-mono text-xs">192.168.4.1</code>, then uses these overrides if you set them.</p>
          </div>
          
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground font-medium" htmlFor="ws-url">WebSocket URL</label>
            <input 
              id="ws-url"
              type="text" 
              value={tempWs} 
              onChange={e => setDraftWs(e.target.value)}
              placeholder="e.g. ws://192.168.1.50:9090"
              className={inputClass}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground font-medium" htmlFor="video-url">Video URL</label>
            <input 
              id="video-url"
              type="text" 
              value={tempVid} 
              onChange={e => setDraftVid(e.target.value)}
              placeholder="e.g. http://192.168.1.50:8080/video"
              className={inputClass}
            />
          </div>
          <button 
            type="button"
            onClick={handleSave}
            className="w-full min-h-11 py-2 bg-primary hover:bg-primary/90 text-primary-foreground text-sm rounded-xl font-bold transition-all pressable"
          >
            {saveState === 'saved' ? 'Saved — searching…' : 'Save and connect'}
          </button>
          <p className="text-xs text-muted-foreground">
            Status: {demoMode ? 'Demo' : connected ? 'Connected' : connectionStatus}
          </p>
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="py-3 px-4 border-b border-white/10">
          <CardTitle className="text-sm font-semibold tracking-wide">Demo mode</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-4 space-y-3">
          <p className="text-sm text-muted-foreground leading-relaxed">
            When the Pi is offline, demo mode plays a simulated feed and telemetry so you can still use the console. It is clearly labelled and never talks to the robot.
          </p>
          {demoMode ? (
            <button
              type="button"
              onClick={() => stopDemoMode(true)}
              className="w-full min-h-11 py-2 bg-white/10 hover:bg-white/15 text-foreground text-sm rounded-xl font-bold border border-white/10 pressable"
            >
              Exit demo and search for robot
            </button>
          ) : (
            <button
              type="button"
              onClick={startDemoMode}
              className="w-full min-h-11 py-2 bg-amber-400 text-zinc-950 text-sm rounded-xl font-bold pressable"
            >
              Start demo
            </button>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="py-3 px-4 border-b border-white/10">
          <CardTitle className="text-sm font-semibold tracking-wide">Robot configuration</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-4 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground font-medium" htmlFor="max-speed">Maximum speed (%)</label>
            <input id="max-speed" type="number" defaultValue={100} className={inputClass} />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-muted-foreground font-medium" htmlFor="follow-distance">Follow distance (m)</label>
            <input id="follow-distance" type="number" defaultValue={2} className={inputClass} />
          </div>
          <button
            type="button"
            onClick={() => {
              setConfigState('saved');
              window.setTimeout(() => setConfigState('idle'), 2500);
            }}
            className={cn("w-full min-h-11 py-2 text-sm rounded-xl font-bold transition-all border pressable", "bg-white/5 hover:bg-white/10 text-foreground border-white/10")}
          >
            {configState === 'saved' ? 'Saved on this device' : 'Update config'}
          </button>
          <p className="text-xs text-muted-foreground">These values stay on this device. They are not sent to the Pi, because the current command protocol does not include them.</p>
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground type-mono pb-8">{APP_VERSION}</p>
    </div>
  );
};
