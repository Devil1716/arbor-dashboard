import React from 'react';
import { Outlet } from 'react-router-dom';
import { TopBar } from './TopBar';
import { BottomNav } from './BottomNav';
import { EmergencyStop } from './EmergencyStop';

export const Layout: React.FC = () => {
  return (
    <div className="relative flex flex-col h-screen overflow-hidden bg-background text-foreground selection:bg-primary/30">
      {/* Elegant Minimalist Background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden bg-gradient-to-br from-zinc-900 via-black to-zinc-900">
        <div className="absolute top-[-20%] left-[-10%] w-[60vw] h-[60vw] bg-white/[0.02] rounded-full blur-[100px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] bg-white/[0.015] rounded-full blur-[120px]" />
        
        {/* Extremely subtle noise for texture */}
        <div className="absolute inset-0 opacity-[0.01]" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg viewBox=%220 0 200 200%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter id=%22noiseFilter%22%3E%3CfeTurbulence type=%22fractalNoise%22 baseFrequency=%220.8%22 numOctaves=%223%22 stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect width=%22100%25%22 height=%22100%25%22 filter=%22url(%23noiseFilter)%22/%3E%3C/svg%3E")' }} />
      </div>
      
      <TopBar />
      <main className="flex-1 overflow-y-auto p-4 pb-32 z-10 relative">
        <Outlet />
      </main>
      
      {/* Floating Bottom Nav Container */}
      <div className="fixed bottom-4 left-4 right-4 z-50 pointer-events-none flex justify-center">
        <div className="pointer-events-auto w-full max-w-sm">
          <BottomNav />
        </div>
      </div>
      
      <EmergencyStop />
    </div>
  );
};
