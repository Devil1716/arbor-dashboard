import React, { useEffect, useRef } from 'react';

export const DemoFeed: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const width = 640;
    const height = 360;
    canvas.width = width;
    canvas.height = height;
    let raf = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      ctx.fillStyle = '#080c12';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#15202c';
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      const y0 = height / 2 + 18 * Math.sin(t * 0.4);
      ctx.fillStyle = '#10201c';
      ctx.fillRect(0, y0, width, height - y0);
      const cx = width / 2 + 40 * Math.sin(t * 0.6);
      const cy = height / 2 + 10 * Math.cos(t * 0.5);
      ctx.strokeStyle = '#00d4e6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 36, 48, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(8, 8, 268, 54);
      ctx.fillStyle = '#00d4e6';
      ctx.font = '16px "JetBrains Mono", monospace';
      ctx.fillText('ARBOR CAM 01', 16, 28);
      ctx.fillStyle = '#c4cdd6';
      ctx.font = '12px "JetBrains Mono", monospace';
      const ts = new Date().toLocaleTimeString();
      ctx.fillText(`${ts}  DEMO FEED`, 16, 48);

      ctx.strokeStyle = '#f5c518';
      ctx.strokeRect(width - 118, 12, 102, 26);
      ctx.fillStyle = '#f5c518';
      ctx.font = 'bold 12px Inter, sans-serif';
      ctx.fillText('DEMO', width - 88, 30);

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full object-cover"
      aria-label="Demo camera feed"
    />
  );
};
