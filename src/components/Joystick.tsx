import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Circle } from 'lucide-react';
import { wsService } from '@/lib/ws';

export const Joystick: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Physical offset of the thumbstick in pixels
  const [stickPos, setStickPos] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  
  const STICK_RADIUS = 30; // 60px diameter
  const CONTAINER_RADIUS = 96; // 192px (w-48) diameter / 2
  const MAX_TRAVEL = CONTAINER_RADIUS - STICK_RADIUS;

  const sendJoystickPayload = useCallback((normalizedX: number, normalizedY: number) => {
    wsService.send({ 
      type: 'joystick', 
      x: Number(normalizedX.toFixed(2)), 
      y: Number(normalizedY.toFixed(2)) 
    });
  }, []);

  const handlePointerMove = useCallback((e: PointerEvent | React.PointerEvent) => {
    if (!isDragging || !containerRef.current) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    // Calculate delta from center (Note: Screen Y goes down, so we invert Y for math convention)
    const dx = e.clientX - centerX;
    const dy = e.clientY - centerY;
    
    // Calculate distance and clamp to MAX_TRAVEL
    const distance = Math.sqrt(dx * dx + dy * dy);
    const clampedDistance = Math.min(distance, MAX_TRAVEL);
    
    // Calculate angle to maintain direction when clamped
    const angle = Math.atan2(dy, dx);
    const finalX = Math.cos(angle) * clampedDistance;
    const finalY = Math.sin(angle) * clampedDistance;

    setStickPos({ x: finalX, y: finalY });

    // Normalize values between -1.0 and 1.0. 
    // Y is inverted here so UP is positive +1.0.
    const normalizedX = finalX / MAX_TRAVEL;
    const normalizedY = -(finalY / MAX_TRAVEL); 
    
    sendJoystickPayload(normalizedX, normalizedY);
  }, [isDragging, sendJoystickPayload]);

  const handlePointerUp = useCallback(() => {
    setIsDragging(false);
    setStickPos({ x: 0, y: 0 });
    sendJoystickPayload(0, 0); // Stop
  }, [sendJoystickPayload]);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
    }
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDragging, handlePointerMove, handlePointerUp]);

  // Keyboard support mapping directly to extremes
  useEffect(() => {
    const activeKeys = new Set<string>();

    const updateFromKeys = () => {
      let nx = 0;
      let ny = 0;

      if (activeKeys.has('ArrowUp')) ny += 1;
      if (activeKeys.has('ArrowDown')) ny -= 1;
      if (activeKeys.has('ArrowLeft')) nx -= 1;
      if (activeKeys.has('ArrowRight')) nx += 1;

      // Normalize if diagonal so length doesn't exceed 1.0
      if (nx !== 0 && ny !== 0) {
        nx *= 0.707;
        ny *= 0.707;
      }

      // Update UI physical position
      // Y is inverted for UI rendering (UP is -Y)
      setStickPos({
        x: nx * MAX_TRAVEL,
        y: -ny * MAX_TRAVEL
      });

      sendJoystickPayload(nx, ny);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        if (!activeKeys.has(e.key)) {
          activeKeys.add(e.key);
          updateFromKeys();
        }
      }
    };
    
    const handleKeyUp = (e: KeyboardEvent) => {
      if (activeKeys.has(e.key)) {
        activeKeys.delete(e.key);
        if (activeKeys.size === 0) {
          // Snap back to center
          setStickPos({ x: 0, y: 0 });
          sendJoystickPayload(0, 0);
        } else {
          updateFromKeys();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [sendJoystickPayload]);

  return (
    <div 
      ref={containerRef}
      className="relative w-48 h-48 bg-card rounded-full flex items-center justify-center shadow-inner border border-border touch-none"
      onPointerDown={(e) => {
        setIsDragging(true);
        handlePointerMove(e);
      }}
    >
      {/* Background crosshairs */}
      <div className="absolute inset-0 flex items-center justify-center opacity-10 pointer-events-none">
        <div className="w-full h-px bg-white" />
        <div className="h-full w-px bg-white absolute" />
      </div>
      
      {/* Draggable Thumbstick */}
      <button 
        className="absolute w-[60px] h-[60px] bg-primary rounded-full flex items-center justify-center shadow-lg border-2 border-primary-foreground transition-shadow touch-none select-none"
        style={{
          transform: `translate(${stickPos.x}px, ${stickPos.y}px)`,
          // Disable transition while dragging for instant 1:1 feel, enable when snapping back
          transitionProperty: isDragging ? 'none' : 'transform',
          transitionDuration: isDragging ? '0s' : '0.2s',
        }}
      >
        <div className="w-8 h-8 rounded-full border-2 border-primary-foreground/30 opacity-50" />
      </button>
      
      {/* Emergency Stop Button (overlay corner) */}
      <div className="absolute -bottom-4 -right-4">
        <button 
          className="w-12 h-12 bg-red-500/20 text-red-500 rounded-full flex items-center justify-center active:bg-red-500 active:text-white border border-red-500/50 transition-colors touch-none"
          onPointerDown={() => {
            setStickPos({ x: 0, y: 0 });
            sendJoystickPayload(0, 0);
          }}
        >
          <Circle className="w-6 h-6 fill-current" />
        </button>
      </div>
    </div>
  );
};
