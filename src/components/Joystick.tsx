import React, { useState, useEffect, useRef, useCallback } from 'react';
import { wsService } from '@/lib/ws';

const STICK_RADIUS = 32; // 64px diameter
const CONTAINER_RADIUS = 104; // 208px (w-52) diameter / 2
const MAX_TRAVEL = CONTAINER_RADIUS - STICK_RADIUS;

export const Joystick: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Physical offset of the thumbstick in pixels
  const [stickPos, setStickPos] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const sendJoystickPayload = useCallback((nx: number, ny: number) => {
    // Differential Drive Kinematics
    let left = (ny + nx) * 255;
    let right = (ny - nx) * 255;
    
    // Normalize to maintain ratio if exceeding 255
    const maxSpeed = Math.max(Math.abs(left), Math.abs(right));
    if (maxSpeed > 255) {
      left = (left / maxSpeed) * 255;
      right = (right / maxSpeed) * 255;
    }
    
    wsService.send({ 
      left: Math.round(left), 
      right: Math.round(right) 
    });
  }, []);

  const handlePointerMove = useCallback((e: PointerEvent | React.PointerEvent, forceDragCheck = false) => {
    if ((!isDragging && !forceDragCheck) || !containerRef.current) return;
    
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
      role="application"
      aria-label="Drive joystick"
      className="relative w-52 h-52 sm:w-56 sm:h-56 rounded-full flex items-center justify-center touch-none select-none bg-[#0c1016] border border-white/10 shadow-[inset_0_0_40px_rgba(0,0,0,0.65)]"
      onPointerDown={(e) => {
        setIsDragging(true);
        handlePointerMove(e, true); // force evaluation even though state hasn't flushed
      }}
    >
      <div className="absolute inset-6 rounded-full border border-white/5" />
      <div className="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
        <div className="w-full h-px bg-white" />
        <div className="h-full w-px bg-white absolute" />
      </div>
      
      <button 
        type="button"
        aria-label="Joystick thumb"
        className="absolute w-[64px] h-[64px] rounded-full flex items-center justify-center touch-none select-none border border-white/40 bg-gradient-to-b from-white/30 to-white/10 shadow-[0_8px_20px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.4)]"
        style={{
          transform: `translate(${stickPos.x}px, ${stickPos.y}px)`,
          transitionProperty: isDragging ? 'none' : 'transform',
          transitionDuration: isDragging ? '0s' : '0.2s',
        }}
      >
        <div className="w-7 h-7 rounded-full border border-primary/70 shadow-[0_0_12px_rgba(0,212,230,0.45)]" />
      </button>
    </div>
  );
};
