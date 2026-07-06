import React, { useCallback, useEffect } from 'react';
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight, Circle } from 'lucide-react';
import { wsService } from '@/lib/ws';

export const DPad: React.FC = () => {
  const send = useCallback((left: number, right: number) => {
    wsService.send({ left, right });
  }, []);

  const stop = useCallback(() => {
    wsService.send({ left: 0, right: 0 });
  }, []);

  const estop = useCallback(() => {
    wsService.send({ command: 'emergency_stop' });
  }, []);

  // Keyboard support for D-Pad
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch(e.key) {
        case 'ArrowUp': send(200, 200); break;
        case 'ArrowDown': send(-200, -200); break;
        case 'ArrowLeft': send(50, 200); break;
        case 'ArrowRight': send(200, 50); break;
        case ' ': estop(); break;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        stop();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [send, stop, estop]);

  const btnClass = "w-16 h-16 bg-white/10 hover:bg-white/20 active:bg-white/30 backdrop-blur-md rounded-xl flex items-center justify-center transition-colors touch-none select-none border border-white/10";

  return (
    <div className="relative w-56 h-56 flex items-center justify-center select-none">
      <div className="grid grid-cols-3 grid-rows-3 gap-2">
        <div /> {/* Top Left */}
        <button 
          className={btnClass}
          onPointerDown={() => send(200, 200)}
          onPointerUp={stop}
          onPointerLeave={stop}
          onTouchStart={(e) => { e.preventDefault(); send(200, 200); }}
          onTouchEnd={(e) => { e.preventDefault(); stop(); }}
        >
          <ChevronUp className="w-8 h-8" />
        </button>
        <div /> {/* Top Right */}
        
        <button 
          className={btnClass}
          onPointerDown={() => send(50, 200)}
          onPointerUp={stop}
          onPointerLeave={stop}
          onTouchStart={(e) => { e.preventDefault(); send(50, 200); }}
          onTouchEnd={(e) => { e.preventDefault(); stop(); }}
        >
          <ChevronLeft className="w-8 h-8" />
        </button>
        <div className="w-16 h-16 flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-white/20" />
        </div>
        <button 
          className={btnClass}
          onPointerDown={() => send(200, 50)}
          onPointerUp={stop}
          onPointerLeave={stop}
          onTouchStart={(e) => { e.preventDefault(); send(200, 50); }}
          onTouchEnd={(e) => { e.preventDefault(); stop(); }}
        >
          <ChevronRight className="w-8 h-8" />
        </button>
        
        <div /> {/* Bottom Left */}
        <button 
          className={btnClass}
          onPointerDown={() => send(-200, -200)}
          onPointerUp={stop}
          onPointerLeave={stop}
          onTouchStart={(e) => { e.preventDefault(); send(-200, -200); }}
          onTouchEnd={(e) => { e.preventDefault(); stop(); }}
        >
          <ChevronDown className="w-8 h-8" />
        </button>
        <div /> {/* Bottom Right */}
      </div>

      {/* Emergency Stop Button (overlay corner) */}
      <div className="absolute -bottom-2 -right-2">
        <button 
          className="w-14 h-14 bg-red-500/80 hover:bg-red-500 backdrop-blur-md text-white rounded-full flex items-center justify-center active:scale-95 shadow-lg border border-red-400/50 transition-all touch-none"
          onPointerDown={(e) => {
            e.stopPropagation();
            stop();
            estop();
          }}
          onTouchStart={(e) => {
            e.preventDefault();
            e.stopPropagation();
            stop();
            estop();
          }}
        >
          <Circle className="w-6 h-6 fill-current" />
        </button>
      </div>
    </div>
  );
};
