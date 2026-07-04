import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useRobotStore } from '@/store/useRobotStore';

export const Settings: React.FC = () => {
  const { wsUrl, videoUrl, setUrls } = useRobotStore();
  const [tempWs, setTempWs] = useState(wsUrl || "ws://robot-ip:9090");
  const [tempVid, setTempVid] = useState(videoUrl || "http://robot-ip:8080/video");

  useEffect(() => {
    if (wsUrl) setTempWs(wsUrl);
    if (videoUrl) setTempVid(videoUrl);
  }, [wsUrl, videoUrl]);

  const handleSave = () => {
    setUrls(tempWs, tempVid);
    alert('Connections Saved! Return to the Dashboard to view the live feed.');
  };

  return (
    <div className="flex flex-col gap-4">
      <Card className="shadow-none">
        <CardHeader className="py-3 px-4 border-b border-white/5">
          <CardTitle className="text-sm">Connection Settings</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-4 space-y-4">
          <div className="bg-white/5 border border-white/10 rounded-xl p-3 text-xs text-white/80">
            <p className="mb-2"><strong className="text-white">Seamless Auto-Discovery is active.</strong></p>
            <p>The app will automatically scan for <code>arbor.local</code>, <code>raspberrypi.local</code>, and AP hotspots on startup.</p>
          </div>
          
          <div className="space-y-1">
            <label className="text-xs text-white/70 font-medium">Custom WebSocket Override</label>
            <input 
              type="text" 
              value={tempWs} 
              onChange={e => setTempWs(e.target.value)}
              placeholder="e.g. ws://192.168.1.50:9090"
              className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all text-white placeholder:text-white/30" 
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-white/70 font-medium">Custom Video Override</label>
            <input 
              type="text" 
              value={tempVid} 
              onChange={e => setTempVid(e.target.value)}
              placeholder="e.g. http://192.168.1.50:8080/video"
              className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all text-white placeholder:text-white/30" 
            />
          </div>
          <button 
            onClick={handleSave}
            className="w-full py-2 bg-primary hover:bg-primary/90 text-white text-sm rounded-xl font-bold transition-all"
          >
            Trigger Auto-Discovery & Save
          </button>
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="py-3 px-4 border-b border-white/5">
          <CardTitle className="text-sm">Robot Configuration</CardTitle>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-4 space-y-4">
          <div className="space-y-1">
            <label className="text-xs text-white/70 font-medium">Maximum Speed (%)</label>
            <input type="number" defaultValue={100} className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all text-white" />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-white/70 font-medium">Follow Distance (m)</label>
            <input type="number" defaultValue={2} className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all text-white" />
          </div>
          <button className="w-full py-2 bg-white/5 hover:bg-white/10 text-white text-sm rounded-xl font-bold transition-all border border-white/10">
            Update Config
          </button>
        </CardContent>
      </Card>
    </div>
  );
};
