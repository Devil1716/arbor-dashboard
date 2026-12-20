export interface WheelCommand {
  left: number;
  right: number;
}

function clampPercent(speedPercent: number): number {
  if (!Number.isFinite(speedPercent)) return 0;
  return Math.min(100, Math.max(0, speedPercent));
}

/** Differential mix. Speed limit scales the result and never gets normalized away. */
export function differentialDrive(
  nx: number,
  ny: number,
  speedPercent: number,
  gain = 1,
): WheelCommand {
  let left = (ny + nx) * 255;
  let right = (ny - nx) * 255;
  const peak = Math.max(Math.abs(left), Math.abs(right));
  if (peak > 255) {
    left = (left / peak) * 255;
    right = (right / peak) * 255;
  }
  const scale = (clampPercent(speedPercent) / 100) * gain;
  return {
    left: Math.round(left * scale),
    right: Math.round(right * scale),
  };
}

export type DpadDirection = 'up' | 'down' | 'left' | 'right';

export function dpadVector(dir: DpadDirection, speedPercent: number): WheelCommand {
  const scale = clampPercent(speedPercent) / 100;
  switch (dir) {
    case 'up':
      return { left: Math.round(200 * scale), right: Math.round(200 * scale) };
    case 'down':
      return { left: Math.round(-200 * scale), right: Math.round(-200 * scale) };
    case 'left':
      return { left: Math.round(50 * scale), right: Math.round(200 * scale) };
    case 'right':
      return { left: Math.round(200 * scale), right: Math.round(50 * scale) };
  }
}

export function speedPreset(percent: number): 'Crawl' | 'Cruise' | 'Sport' {
  if (percent <= 45) return 'Crawl';
  if (percent >= 85) return 'Sport';
  return 'Cruise';
}
