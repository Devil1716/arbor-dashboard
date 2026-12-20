export type ConnectionPhase =
  | 'discovering'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'offline';

export type ConnectionEvent =
  | { type: 'start'; online: boolean }
  | { type: 'discover' }
  | { type: 'dial' }
  | { type: 'open' }
  | { type: 'drop'; online: boolean }
  | { type: 'discovery_failed'; online: boolean }
  | { type: 'offline' }
  | { type: 'online' }
  | { type: 'foreground'; online: boolean };

export const CONTROL_PORT = 9095;
export const VIDEO_PORT = 8080;
export const TAILSCALE_HOST = 'babyyoda.tail8d4ec0.ts.net';
export const TAILSCALE_WS_URL = `ws://${TAILSCALE_HOST}:${CONTROL_PORT}`;
export const HIGH_LATENCY_MS = 250;
export const DRIVE_REPEAT_MS = 120;

export const DEFAULT_WS_URLS = [
  TAILSCALE_WS_URL,
  `ws://arbor.local:${CONTROL_PORT}`,
  `ws://raspberrypi.local:${CONTROL_PORT}`,
  `ws://192.168.4.1:${CONTROL_PORT}`,
] as const;

export const BACKOFF_BASE_MS = 500;
export const BACKOFF_CAP_MS = 15_000;
export const HEARTBEAT_MS = 2_000;
export const LINK_STALE_MS = 7_000;
export const PROBE_TIMEOUT_MS = 5_000;
export const COMMAND_TIMEOUT_MS = 3_500;
export const TELEMETRY_FLUSH_MS = 80;
export const STREAM_STALL_MS = 8_000;

export function reduceConnection(phase: ConnectionPhase, event: ConnectionEvent): ConnectionPhase {
  switch (event.type) {
    case 'start':
      return event.online ? 'discovering' : 'offline';
    case 'discover':
      return 'discovering';
    case 'dial':
      return 'connecting';
    case 'open':
      return 'connected';
    case 'drop':
    case 'discovery_failed':
      return event.online ? 'reconnecting' : 'offline';
    case 'offline':
      return 'offline';
    case 'online':
      if (phase === 'connected' || phase === 'connecting' || phase === 'discovering') return phase;
      return 'reconnecting';
    case 'foreground':
      if (phase === 'connected' || phase === 'connecting' || phase === 'discovering') return phase;
      return event.online ? 'reconnecting' : 'offline';
    default:
      return phase;
  }
}

export function backoffDelay(
  attempt: number,
  random: () => number = Math.random,
  base = BACKOFF_BASE_MS,
  cap = BACKOFF_CAP_MS,
): number {
  const n = Math.max(0, Math.floor(attempt));
  const exp = Math.min(cap, base * 2 ** n);
  const unit = Math.min(1, Math.max(0, random()));
  const jitter = (unit * 2 - 1) * exp * 0.2;
  return Math.max(0, Math.round(exp + jitter));
}

export function orderEndpoints(
  preferred: string | null | undefined,
  lastKnown: string | null | undefined,
  defaults: readonly string[] = DEFAULT_WS_URLS,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (url?: string | null) => {
    if (!url) return;
    const trimmed = url.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    out.push(trimmed);
  };
  push(preferred);
  push(lastKnown);
  for (const url of defaults) push(url);
  return out;
}

export function canonicalizeWsUrl(url: URL): string {
  const path = url.pathname === '/' ? '' : url.pathname;
  const port = url.port ? `:${url.port}` : '';
  return `${url.protocol}//${url.hostname}${port}${path}${url.search}`;
}

export function validateWsUrl(input: string): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: 'Enter a WebSocket URL.' };
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, error: 'That URL is not valid.' };
  }
  if (url.protocol !== 'ws:' && url.protocol !== 'wss:') {
    return { ok: false, error: 'Use ws:// or wss://.' };
  }
  if (!url.hostname) return { ok: false, error: 'URL needs a host.' };
  if (url.port) {
    const port = Number(url.port);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      return { ok: false, error: 'Port must be between 1 and 65535.' };
    }
  }
  return { ok: true, url: canonicalizeWsUrl(url) };
}

export function validateVideoUrl(
  input: string,
): { ok: true; url: string | null } | { ok: false; error: string } {
  const trimmed = input.trim();
  if (!trimmed) return { ok: true, url: null };
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, error: 'That video URL is not valid.' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, error: 'Video URL must start with http:// or https://.' };
  }
  if (!url.hostname) return { ok: false, error: 'Video URL needs a host.' };
  return { ok: true, url: url.toString() };
}

export type VideoQuality = 'full' | 'lo';

/** Old installs saved port 9090. The live control server is on 9095. */
export function migrateControlUrl(input: string): string {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== 'ws:' && url.protocol !== 'wss:') return input.trim();
    if (url.port === '9090') url.port = String(CONTROL_PORT);
    return canonicalizeWsUrl(url);
  } catch {
    return input.trim();
  }
}

export function hotspotWsUrl(ip: string): { ok: true; url: string } | { ok: false; error: string } {
  const host = ip.trim().replace(/^ws:\/\//, '').replace(/:\d+$/, '');
  if (!host) return { ok: false, error: 'Enter the hotspot IP.' };
  if (!/^[a-zA-Z0-9.-]+$/.test(host)) return { ok: false, error: 'That IP or host is not valid.' };
  return { ok: true, url: `ws://${host}:${CONTROL_PORT}` };
}

export function videoUrlFromWs(wsUrl: string, quality: VideoQuality = 'full', port = VIDEO_PORT): string | null {
  try {
    const url = new URL(wsUrl);
    if (!url.hostname) return null;
    const path = quality === 'lo' ? '/video_lo' : '/video';
    return `http://${url.hostname}:${port}${path}`;
  } catch {
    return null;
  }
}

export function streamQuality(latencyMs: number | null, override: VideoQuality | null): VideoQuality {
  if (override) return override;
  if (latencyMs != null && latencyMs >= HIGH_LATENCY_MS) return 'lo';
  return 'full';
}

export function endpointLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname;
  } catch {
    return url;
  }
}

export function phaseLabel(phase: ConnectionPhase): string {
  switch (phase) {
    case 'discovering':
      return 'Discovering';
    case 'connecting':
      return 'Connecting';
    case 'connected':
      return 'Connected';
    case 'reconnecting':
      return 'Reconnecting';
    case 'offline':
      return 'Offline';
  }
}

export function formatLatency(ms: number | null): string {
  if (ms == null || !Number.isFinite(ms)) return 'unknown';
  return `${Math.max(0, Math.round(ms))} ms`;
}

export function isLinkStale(now: number, lastRxAt: number, staleMs = LINK_STALE_MS): boolean {
  if (lastRxAt <= 0) return false;
  return now - lastRxAt >= staleMs;
}

export function controlsEnabled(phase: ConnectionPhase, emergencyStop: boolean): boolean {
  return phase === 'connected' && !emergencyStop;
}

export function telemetryIsStale(phase: ConnectionPhase, lastTelemetryAt: number | null): boolean {
  return phase !== 'connected' && lastTelemetryAt != null;
}

export type CommandReason = 'offline' | 'queued' | 'closed' | 'timeout' | 'lost';

export interface CommandResult {
  ok: boolean;
  reason?: CommandReason;
  queued?: boolean;
  command?: string;
}

export type CommandAction =
  | { action: 'send' }
  | { action: 'send_and_hold' }
  | { action: 'queue' }
  | { action: 'reject'; reason: 'offline' };

export function isEmergencyStop(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  return (payload as { command?: unknown }).command === 'emergency_stop';
}

export function commandLabel(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return 'command';
  const record = payload as { command?: unknown; left?: unknown; type?: unknown };
  if (typeof record.command === 'string') return record.command;
  if (typeof record.left === 'number') return 'drive';
  if (record.type === 'track') return 'track';
  return 'command';
}

const WATCHED_COMMANDS = new Set([
  'set_mode',
  'LOCK_FACE',
  'UNLOCK_TARGET',
  'clear_emergency_stop',
  'set_ble_target',
]);

export function shouldWatchCommand(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return false;
  const command = (payload as { command?: unknown }).command;
  return typeof command === 'string' && WATCHED_COMMANDS.has(command);
}

export function decideCommand(socketOpen: boolean, payload: unknown): CommandAction {
  if (isEmergencyStop(payload)) {
    return socketOpen ? { action: 'send_and_hold' } : { action: 'queue' };
  }
  if (!socketOpen) return { action: 'reject', reason: 'offline' };
  return { action: 'send' };
}

export type InFlightStatus = 'pending' | 'ok' | 'timeout' | 'lost';

export function resolveInFlight(opts: {
  sentAt: number;
  now: number;
  lastRxAt: number;
  ack: boolean;
  socketOpen: boolean;
  timeoutMs: number;
}): InFlightStatus {
  if (opts.ack) return 'ok';
  if (!opts.socketOpen) return 'lost';
  // Strictly after the send. The open handshake shares the send timestamp and must not count.
  if (opts.lastRxAt > opts.sentAt) return 'ok';
  if (opts.now - opts.sentAt >= opts.timeoutMs) return 'timeout';
  return 'pending';
}

export function streamRetryDelay(attempt: number, random: () => number = Math.random): number {
  return backoffDelay(attempt, random, 700, 8_000);
}

export interface LinkSnapshot {
  phase: ConnectionPhase;
  url: string | null;
  targetUrl: string | null;
  lastKnown: string | null;
  latencyMs: number | null;
  attempt: number;
  lastError: string | null;
  estopQueued: boolean;
}
