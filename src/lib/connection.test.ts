import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  backoffDelay,
  controlsEnabled,
  decideCommand,
  isLinkStale,
  orderEndpoints,
  phaseLabel,
  reduceConnection,
  resolveInFlight,
  streamRetryDelay,
  telemetryIsStale,
  validateVideoUrl,
  validateWsUrl,
  videoUrlFromWs,
  streamQuality,
  migrateControlUrl,
  formatLatency,
  hotspotWsUrl,
} from '@/lib/connection';
import { differentialDrive, dpadVector, speedPreset } from '@/lib/drive';
import { catalog, endpointTone } from '@/lib/endpoints';
import { createBatcher, formatUptime, parseTelemetry } from '@/lib/telemetry';

describe('connection state machine', () => {
  it('walks the live link phases', () => {
    let phase = reduceConnection('offline', { type: 'start', online: true });
    expect(phase).toBe('discovering');
    phase = reduceConnection(phase, { type: 'dial' });
    expect(phase).toBe('connecting');
    phase = reduceConnection(phase, { type: 'open' });
    expect(phase).toBe('connected');
    phase = reduceConnection(phase, { type: 'drop', online: true });
    expect(phase).toBe('reconnecting');
    phase = reduceConnection(phase, { type: 'offline' });
    expect(phase).toBe('offline');
    phase = reduceConnection(phase, { type: 'online' });
    expect(phase).toBe('reconnecting');
  });

  it('stays offline when discovery starts without a network', () => {
    expect(reduceConnection('offline', { type: 'start', online: false })).toBe('offline');
    expect(reduceConnection('discovering', { type: 'discovery_failed', online: false })).toBe('offline');
    expect(reduceConnection('connected', { type: 'drop', online: false })).toBe('offline');
  });

  it('does not downgrade an open or in-progress link when the network returns', () => {
    expect(reduceConnection('connected', { type: 'online' })).toBe('connected');
    expect(reduceConnection('discovering', { type: 'foreground', online: true })).toBe('discovering');
    expect(reduceConnection('connecting', { type: 'foreground', online: false })).toBe('connecting');
    expect(reduceConnection('reconnecting', { type: 'foreground', online: false })).toBe('offline');
  });

  it('labels every phase', () => {
    expect(phaseLabel('discovering')).toBe('Discovering');
    expect(phaseLabel('connecting')).toBe('Connecting');
    expect(phaseLabel('connected')).toBe('Connected');
    expect(phaseLabel('reconnecting')).toBe('Reconnecting');
    expect(phaseLabel('offline')).toBe('Offline');
  });
});

describe('backoff and heartbeat', () => {
  it('grows exponentially, applies jitter, and caps', () => {
    expect(backoffDelay(0, () => 0.5)).toBe(500);
    expect(backoffDelay(1, () => 0.5)).toBe(1000);
    expect(backoffDelay(2, () => 0.5)).toBe(2000);
    expect(backoffDelay(1, () => 0)).toBe(800);
    expect(backoffDelay(1, () => 1)).toBe(1200);
    expect(backoffDelay(12, () => 0.5)).toBe(15_000);
    expect(backoffDelay(3, () => 0.5, 700, 8_000)).toBe(5600);
  });

  it('uses a shorter camera backoff', () => {
    expect(streamRetryDelay(0, () => 0.5)).toBe(700);
    expect(streamRetryDelay(8, () => 0.5)).toBe(8_000);
  });

  it('treats a quiet socket as stale and ignores a clock that never started', () => {
    expect(isLinkStale(10_000, 0, 7_000)).toBe(false);
    expect(isLinkStale(10_000, 4_000, 7_000)).toBe(false);
    expect(isLinkStale(10_000, 3_000, 7_000)).toBe(true);
  });
});

describe('discovery order and url validation', () => {
  it('tries the preferred endpoint, then the last good one, then defaults', () => {
    expect(orderEndpoints('ws://10.0.0.9:9095', 'ws://192.168.1.20:9095')).toEqual([
      'ws://10.0.0.9:9095',
      'ws://192.168.1.20:9095',
      'ws://babyyoda.tail8d4ec0.ts.net:9095',
      'ws://arbor.local:9095',
      'ws://raspberrypi.local:9095',
      'ws://192.168.4.1:9095',
    ]);
  });

  it('dedupes a preferred url that is already the last good default', () => {
    expect(orderEndpoints('ws://arbor.local:9095', 'ws://arbor.local:9095')).toEqual([
      'ws://arbor.local:9095',
      'ws://babyyoda.tail8d4ec0.ts.net:9095',
      'ws://raspberrypi.local:9095',
      'ws://192.168.4.1:9095',
    ]);
  });

  it('accepts ws and wss urls and rejects everything else', () => {
    expect(validateWsUrl(' ws://192.168.1.50:9090 ')).toEqual({ ok: true, url: 'ws://192.168.1.50:9090' });
    expect(validateWsUrl('wss://robot.example/socket')).toEqual({ ok: true, url: 'wss://robot.example/socket' });
    expect(validateWsUrl('http://robot.local:9090').ok).toBe(false);
    expect(validateWsUrl('not a url').ok).toBe(false);
    expect(validateWsUrl('').ok).toBe(false);
  });

  it('allows an empty video override and rejects non-http urls', () => {
    expect(validateVideoUrl('')).toEqual({ ok: true, url: null });
    expect(validateVideoUrl('http://192.168.1.50:8080/video').ok).toBe(true);
    expect(validateVideoUrl('ws://192.168.1.50:8080/video').ok).toBe(false);
  });

  it('derives the mjpeg host from the winning socket', () => {
    expect(videoUrlFromWs('ws://arbor.local:9095')).toBe('http://arbor.local:8080/video');
    expect(videoUrlFromWs('ws://babyyoda.tail8d4ec0.ts.net:9095', 'lo')).toBe('http://babyyoda.tail8d4ec0.ts.net:8080/video_lo');
    expect(videoUrlFromWs('not-a-url')).toBeNull();
    expect(streamQuality(null, null)).toBe('full');
    expect(streamQuality(250, null)).toBe('lo');
    expect(streamQuality(40, 'lo')).toBe('lo');
    expect(migrateControlUrl('ws://babyyoda.tail8d4ec0.ts.net:9090')).toBe('ws://babyyoda.tail8d4ec0.ts.net:9095');
    expect(formatLatency(null)).toBe('unknown');
    expect(hotspotWsUrl('192.168.4.1')).toEqual({ ok: true, url: 'ws://192.168.4.1:9095' });
  });
});

describe('command guarding', () => {
  it('rejects movement while the socket is down and queues emergency stop', () => {
    expect(decideCommand(false, { left: 10, right: 10 })).toEqual({ action: 'reject', reason: 'offline' });
    expect(decideCommand(false, { command: 'set_mode', mode: 'MANUAL' })).toEqual({ action: 'reject', reason: 'offline' });
    expect(decideCommand(false, { command: 'emergency_stop' })).toEqual({ action: 'queue' });
    expect(decideCommand(true, { command: 'emergency_stop' })).toEqual({ action: 'send_and_hold' });
    expect(decideCommand(true, { left: 1, right: 1 })).toEqual({ action: 'send' });
  });

  it('confirms a command from later traffic and times out a silent half-open link', () => {
    expect(resolveInFlight({
      sentAt: 1000,
      now: 1500,
      lastRxAt: 1600,
      ack: false,
      socketOpen: true,
      timeoutMs: 3500,
    })).toBe('ok');
    expect(resolveInFlight({
      sentAt: 1000,
      now: 5000,
      lastRxAt: 900,
      ack: false,
      socketOpen: true,
      timeoutMs: 3500,
    })).toBe('timeout');
    expect(resolveInFlight({
      sentAt: 1000,
      now: 1200,
      lastRxAt: 900,
      ack: false,
      socketOpen: false,
      timeoutMs: 3500,
    })).toBe('lost');
    expect(resolveInFlight({
      sentAt: 1000,
      now: 1200,
      lastRxAt: 900,
      ack: true,
      socketOpen: true,
      timeoutMs: 3500,
    })).toBe('ok');
  });

  it('gates manual drive and keeps held telemetry visible', () => {
    expect(controlsEnabled('connected', false)).toBe(true);
    expect(controlsEnabled('connected', true)).toBe(false);
    expect(controlsEnabled('reconnecting', false)).toBe(false);
    expect(telemetryIsStale('reconnecting', 10)).toBe(true);
    expect(telemetryIsStale('connected', 10)).toBe(false);
    expect(telemetryIsStale('offline', null)).toBe(false);
  });
});

describe('drive mix', () => {
  it('scales differential output by the speed limit without renormalizing it away', () => {
    expect(differentialDrive(0, 1, 100)).toEqual({ left: 255, right: 255 });
    expect(differentialDrive(0, 1, 50)).toEqual({ left: 128, right: 128 });
    expect(differentialDrive(1, 1, 100)).toEqual({ left: 255, right: 0 });
    expect(differentialDrive(0, 1, 100, 0.35).left).toBe(89);
  });

  it('keeps the original d-pad ratios at full speed', () => {
    expect(dpadVector('up', 100)).toEqual({ left: 200, right: 200 });
    expect(dpadVector('left', 100)).toEqual({ left: 50, right: 200 });
    expect(dpadVector('down', 50)).toEqual({ left: -100, right: -100 });
    expect(speedPreset(25)).toBe('Crawl');
    expect(speedPreset(55)).toBe('Cruise');
    expect(speedPreset(90)).toBe('Sport');
  });
});

describe('telemetry parsing', () => {
  it('maps the pi payload and ignores control-plane messages', () => {
    expect(formatUptime(7265)).toBe('02:01:05');
    const patch = parseTelemetry({
      battery: 86,
      wifiStrength: 'Strong',
      system: { cpu_percent: 23, ram_percent: 41, temperature_c: 47, uptime_seconds: 7265 },
      ultrasonics: { front: 48, rear: 130, left: 62, right: 71 },
      setMode: 'nope',
      phase: 'offline',
    });
    expect(patch).toMatchObject({
      battery: 86,
      wifiStrength: 'Strong',
      cpuUsage: 23,
      ramUsage: 41,
      temperature: 47,
      uptime: '02:01:05',
      ultrasonics: { front: 48, rear: 130, left: 62, right: 71 },
    });
    expect(patch).not.toHaveProperty('setMode');
    expect(patch).not.toHaveProperty('phase');
    expect(parseTelemetry({ type: 'ping', t: 1 })).toBeNull();
    expect(parseTelemetry({ type: 'telemetry', data: { battery: 12 } })).toEqual({ battery: 12 });
  });

  it('coalesces rapid patches into one flush', () => {
    vi.useFakeTimers();
    const flush = vi.fn();
    const batcher = createBatcher<{ battery?: number; cpuUsage?: number }>(80, flush);
    batcher.push({ battery: 80 });
    batcher.push({ cpuUsage: 10 });
    batcher.push({ battery: 81 });
    expect(flush).not.toHaveBeenCalled();
    vi.advanceTimersByTime(80);
    expect(flush).toHaveBeenCalledTimes(1);
    expect(flush).toHaveBeenCalledWith({ battery: 81, cpuUsage: 10 });
    batcher.dispose();
  });

  afterEach(() => {
    vi.useRealTimers();
  });
});

describe('endpoint catalog', () => {
  it('keeps builtins, surfaces a saved host, and marks the live card', () => {
    const list = catalog(
      [{ id: 'custom', name: 'Bench', url: 'ws://10.0.0.4:9090', detail: 'Custom' }],
      'ws://10.1.1.1:9090',
      'ws://10.0.0.4:9090',
    );
    expect(list.map((item) => item.url)).toContain('ws://babyyoda.tail8d4ec0.ts.net:9095');
    expect(list.map((item) => item.url)).toContain('ws://arbor.local:9095');
    expect(list.map((item) => item.url)).toContain('ws://10.0.0.4:9090');
    expect(list[0]?.url).toBe('ws://10.0.0.4:9090');
    expect(list.map((item) => item.url)).toContain('ws://10.1.1.1:9090');
    expect(endpointTone('ws://10.0.0.4:9090', 'connected', 'ws://10.0.0.4:9090', 'ws://10.0.0.4:9090', null)).toEqual({
      label: 'Connected',
      tone: 'live',
    });
    expect(endpointTone('ws://arbor.local:9095', 'discovering', null, null, 'ws://arbor.local:9095').label).toBe('Searching');
    expect(endpointTone('ws://192.168.4.1:9095', 'offline', null, null, null).label).toBe('Available');
  });
});
