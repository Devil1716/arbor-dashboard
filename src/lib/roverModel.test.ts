import { describe, expect, it } from 'vitest';
import { buildRover, clearanceColor, countTriangles, motorOmega, preferredStage, tiltRadians } from '@/lib/roverModel';

describe('rover stage', () => {
  it('opens the 3D rover when the camera is offline or still', () => {
    expect(preferredStage(false, false)).toBe('model');
    expect(preferredStage(false, true)).toBe('model');
    expect(preferredStage(true, true)).toBe('model');
    expect(preferredStage(true, false)).toBe('camera');
  });

  it('colors clearance the same way the cockpit does', () => {
    expect(clearanceColor(48, true)).toBe(0xff453a);
    expect(clearanceColor(62, true)).toBe(0xff9f0a);
    expect(clearanceColor(130, true)).toBe(0x30d158);
    expect(clearanceColor(10, false)).toBe(0x3a3a3c);
  });

  it('spins the wheels from throttle and the speed limit', () => {
    expect(motorOmega(0, 72)).toBe(0);
    expect(motorOmega(1, 100)).toBeCloseTo(7.5);
    expect(motorOmega(50, 100)).toBeCloseTo(3.75);
    expect(motorOmega(-1, 72)).toBeCloseTo(-5.4);
  });

  it('keeps imu tilt in a calm range', () => {
    expect(tiltRadians(1.2)).toBeCloseTo((1.2 * Math.PI) / 180);
    expect(tiltRadians(90)).toBeCloseTo(0.28);
    expect(tiltRadians(Number.NaN)).toBe(0);
  });

  it('builds the rover under the triangle budget with four wheels', () => {
    const rover = buildRover();
    expect(rover.wheels.left).toHaveLength(2);
    expect(rover.wheels.right).toHaveLength(2);
    expect(countTriangles(rover.root)).toBeLessThan(12000);
    rover.dispose();
  });
});