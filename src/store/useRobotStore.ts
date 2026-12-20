import { create } from 'zustand';
import { Geolocation } from '@capacitor/geolocation';
import {
  TELEMETRY_FLUSH_MS,
  endpointLabel,
  hotspotWsUrl,
  migrateControlUrl,
  streamQuality,
  telemetryIsStale,
  validateVideoUrl,
  validateWsUrl,
  videoUrlFromWs,
  type VideoQuality,
  type ConnectionPhase,
  type LinkSnapshot,
} from '@/lib/connection';
import type { RobotEndpoint } from '@/lib/endpoints';
import { createBatcher, parseTelemetry, type TelemetryPatch, type WifiStrength } from '@/lib/telemetry';
import { wsService } from '@/lib/ws';

export type RobotMode = 'Manual' | 'Autonomous' | 'GPS Follow' | 'BLE Follow' | 'Human Tracking';

const PREFERRED_KEY = 'arbor.preferredUrl';
const VIDEO_KEY = 'arbor.videoUrl';
const VIDEO_LOCK_KEY = 'arbor.videoLocked';
const SPEED_KEY = 'arbor.maxSpeed';
const FOLLOW_KEY = 'arbor.followDistance';
const CUSTOM_KEY = 'arbor.customEndpoints';
const VIDEO_QUALITY_KEY = 'arbor.videoQuality';
const HOTSPOT_KEY = 'arbor.hotspotIp';

export type ConnectionStatus = 'idle' | 'discovering' | 'connected' | 'reconnecting' | 'offline';

export interface RobotState {
  phase: ConnectionPhase;
  connected: boolean;
  connectionStatus: ConnectionStatus;
  demoMode: boolean;
  battery: number;
  wifiStrength: WifiStrength;
  mode: RobotMode;
  emergencyStop: boolean;
  estopQueued: boolean;
  wsUrl: string | null;
  targetUrl: string | null;
  lastKnownUrl: string | null;
  preferredUrl: string | null;
  videoUrl: string | null;
  videoLocked: boolean;
  videoQuality: VideoQuality | null;
  hotspotIp: string;
  latencyMs: number | null;
  reconnectAttempt: number;
  linkError: string | null;
  lastTelemetryAt: number | null;
  telemetryStale: boolean;
  streamNonce: number;
  maxSpeed: number;
  followDistance: number;
  customEndpoints: RobotEndpoint[];
  ultrasonics: { front: number; rear: number; left: number; right: number };
  imu: { roll: number; pitch: number; yaw: number };
  motors: { left: number; right: number };
  cpuUsage: number;
  ramUsage: number;
  temperature: number;
  uptime: string;
  robotLocation: { lat: number; lng: number } | null;
  phoneLocation: { lat: number; lng: number } | null;
  gpsIntervalId: ReturnType<typeof setInterval> | null;
  ros2Agents: {
    navigator: number;
    hazard: number;
    social: number;
    activeWinner: string;
  };
  setMode: (mode: RobotMode) => Promise<{ ok: boolean; reason?: string }>;
  setEmergencyStop: (active: boolean) => { ok: boolean; reason?: string; queued?: boolean };
  preferEndpoint: (url: string) => { ok: true; url: string } | { ok: false; error: string };
  addEndpoint: (ws: string, video: string) => { ok: true } | { ok: false; error: string };
  setVideoQuality: (quality: VideoQuality | null) => void;
  setHotspotIp: (ip: string) => { ok: true; url: string } | { ok: false; error: string };
  rediscover: () => void;
  setMaxSpeed: (value: number) => void;
  setFollowDistance: (value: number) => { ok: boolean; reason?: string };
  bumpStream: () => void;
  applyLink: (snap: LinkSnapshot) => void;
  setPhoneLocation: (lat: number, lng: number) => void;
  updateTelemetry: (data: Partial<RobotState>) => void;
  startDemoMode: () => void;
  stopDemoMode: (resumeDiscovery?: boolean) => void;
  init: () => void;
}

function storageGet(key: string): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode or quota */
  }
}

function storageRemove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* private mode */
  }
}

function readMigratedUrl(key: string): string | null {
  const raw = storageGet(key);
  if (!raw) return null;
  const migrated = migrateControlUrl(raw);
  if (migrated !== raw) storageSet(key, migrated);
  return migrated;
}

function readQuality(): VideoQuality | null {
  const raw = storageGet(VIDEO_QUALITY_KEY);
  return raw === 'full' || raw === 'lo' ? raw : null;
}

function readNumber(key: string, fallback: number, min: number, max: number) {
  const raw = storageGet(key);
  if (raw == null) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function isEndpoint(value: unknown): value is RobotEndpoint {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === 'string' && typeof record.name === 'string' && typeof record.url === 'string' && typeof record.detail === 'string';
}

function readEndpoints(): RobotEndpoint[] {
  const raw = storageGet(CUSTOM_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEndpoint).map((item) => ({ ...item, url: migrateControlUrl(item.url) }));
  } catch {
    return [];
  }
}

function commandMode(mode: RobotMode) {
  switch (mode) {
    case 'Autonomous':
      return 'AUTONOMOUS';
    case 'GPS Follow':
      return 'GPS_FOLLOW';
    case 'BLE Follow':
      return 'BLE_FOLLOW';
    case 'Human Tracking':
      return 'HUMAN_TRACKING';
    default:
      return 'MANUAL';
  }
}

const telemetryBatcher = createBatcher<TelemetryPatch>(TELEMETRY_FLUSH_MS, (patch) => {
  useRobotStore.setState({
    ...patch,
    lastTelemetryAt: Date.now(),
    telemetryStale: false,
  });
});

let bound = false;
export function bindStoreToLink() {
  if (bound) return;
  bound = true;
  wsService.subscribe((snap) => {
    useRobotStore.getState().applyLink(snap);
  });
  wsService.addHandler((data) => {
    const patch = parseTelemetry(data);
    if (!patch) return;
    telemetryBatcher.push(patch);
  });
}

export const useRobotStore = create<RobotState>((set, get) => ({
  phase: 'discovering',
  connected: false,
  connectionStatus: 'idle',
  demoMode: false,
  battery: 0,
  wifiStrength: 'Disconnected',
  mode: 'Manual',
  emergencyStop: false,
  estopQueued: false,
  wsUrl: storageGet(PREFERRED_KEY),
  targetUrl: null,
  lastKnownUrl: readMigratedUrl('arbor.lastWsUrl'),
  preferredUrl: readMigratedUrl(PREFERRED_KEY),
  videoUrl: storageGet(VIDEO_KEY),
  videoLocked: storageGet(VIDEO_LOCK_KEY) === '1',
  videoQuality: readQuality(),
  hotspotIp: storageGet(HOTSPOT_KEY) ?? '192.168.4.1',
  latencyMs: null,
  reconnectAttempt: 0,
  linkError: null,
  lastTelemetryAt: null,
  telemetryStale: false,
  streamNonce: 0,
  maxSpeed: readNumber(SPEED_KEY, 72, 10, 100),
  followDistance: readNumber(FOLLOW_KEY, 2, 0.5, 8),
  customEndpoints: readEndpoints(),
  ultrasonics: { front: 0, rear: 0, left: 0, right: 0 },
  imu: { roll: 0, pitch: 0, yaw: 0 },
  motors: { left: 0, right: 0 },
  cpuUsage: 0,
  ramUsage: 0,
  temperature: 0,
  uptime: '00:00:00',
  robotLocation: null,
  phoneLocation: null,
  gpsIntervalId: null,
  ros2Agents: { navigator: 0, hazard: 0, social: 0, activeWinner: 'None' },

  applyLink: (snap) => {
    const state = get();
    if (state.demoMode) return;
    const quality = streamQuality(snap.latencyMs, state.videoQuality);
    const videoUrl = snap.url && !state.videoLocked ? videoUrlFromWs(snap.url, quality) : state.videoUrl;
    if (snap.phase === 'connected' && snap.url) storageSet(PREFERRED_KEY, snap.url);
    set({
      phase: snap.phase,
      connected: snap.phase === 'connected',
      connectionStatus: snap.phase === 'connecting' ? 'discovering' : snap.phase,
      wsUrl: snap.url ?? state.wsUrl,
      targetUrl: snap.targetUrl,
      lastKnownUrl: snap.lastKnown,
      preferredUrl: snap.phase === 'connected' && snap.url ? snap.url : state.preferredUrl,
      latencyMs: snap.latencyMs,
      reconnectAttempt: snap.attempt,
      linkError: snap.lastError,
      estopQueued: snap.estopQueued,
      videoUrl,
      telemetryStale: telemetryIsStale(snap.phase, state.lastTelemetryAt),
    });
  },

  setMode: async (mode) => {
    const result = wsService.send({ command: 'set_mode', mode: commandMode(mode) });
    if (!result.ok) return result;

    const current = get();
    if (current.gpsIntervalId) {
      clearInterval(current.gpsIntervalId);
      set({ gpsIntervalId: null });
    }
    set({ mode });

    if (mode === 'BLE Follow') {
      wsService.send({ command: 'set_ble_target', mac: 'A8:BA:69:FA:5B:6E' });
    }

    if (mode === 'GPS Follow' && !get().demoMode) {
      try {
        const permissions = await Geolocation.checkPermissions();
        if (permissions.location !== 'granted') await Geolocation.requestPermissions();
        const id = setInterval(() => {
          void (async () => {
            try {
              const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true });
              get().setPhoneLocation(pos.coords.latitude, pos.coords.longitude);
              wsService.send({
                command: 'target_gps',
                lat: pos.coords.latitude,
                lon: pos.coords.longitude,
              });
            } catch (err) {
              console.error('GPS fetch failed', err);
            }
          })();
        }, 1000);
        set({ gpsIntervalId: id });
      } catch (err) {
        console.error('Failed to setup GPS tracking', err);
      }
    }

    return result;
  },

  setEmergencyStop: (active) => {
    if (!active) {
      const result = wsService.send({ command: 'clear_emergency_stop' });
      if (!result.ok) return result;
      wsService.clearEstop();
      set({ emergencyStop: false });
      return result;
    }
    set({ emergencyStop: true });
    return wsService.send({ command: 'emergency_stop' });
  },

  preferEndpoint: (url) => {
    const check = validateWsUrl(url);
    if (!check.ok) return check;
    storageSet(PREFERRED_KEY, check.url);
    const videoUrl = get().videoLocked ? get().videoUrl : videoUrlFromWs(check.url, streamQuality(get().latencyMs, get().videoQuality));
    set({ preferredUrl: check.url, wsUrl: check.url, videoUrl });
    wsService.prefer(check.url);
    return { ok: true as const, url: check.url };
  },

  addEndpoint: (ws, video) => {
    const check = validateWsUrl(ws);
    if (!check.ok) return check;
    const vid = validateVideoUrl(video);
    if (!vid.ok) return vid;
    const endpoint: RobotEndpoint = {
      id: check.url,
      name: endpointLabel(check.url),
      url: check.url,
      detail: 'Custom',
    };
    const customEndpoints = [...get().customEndpoints.filter((item) => item.url !== check.url), endpoint];
    storageSet(CUSTOM_KEY, JSON.stringify(customEndpoints));
    const videoUrl = vid.url ?? videoUrlFromWs(check.url);
    const videoLocked = vid.url != null;
    if (videoUrl) storageSet(VIDEO_KEY, videoUrl);
    storageSet(VIDEO_LOCK_KEY, videoLocked ? '1' : '0');
    set({ customEndpoints, videoUrl, videoLocked });
    get().preferEndpoint(check.url);
    return { ok: true as const };
  },

  setVideoQuality: (quality) => {
    if (quality) storageSet(VIDEO_QUALITY_KEY, quality);
    else storageRemove(VIDEO_QUALITY_KEY);
    const state = get();
    const host = state.wsUrl ?? state.preferredUrl;
    const videoUrl = state.videoLocked || !host ? state.videoUrl : videoUrlFromWs(host, streamQuality(state.latencyMs, quality));
    set({ videoQuality: quality, videoUrl, streamNonce: state.streamNonce + 1 });
  },

  setHotspotIp: (ip) => {
    const built = hotspotWsUrl(ip);
    if (!built.ok) return built;
    storageSet(HOTSPOT_KEY, ip.trim());
    set({ hotspotIp: ip.trim() });
    return get().preferEndpoint(built.url);
  },

  rediscover: () => {
    wsService.rediscover(get().preferredUrl);
  },

  setMaxSpeed: (value) => {
    const maxSpeed = Math.min(100, Math.max(10, Math.round(value)));
    storageSet(SPEED_KEY, String(maxSpeed));
    set({ maxSpeed });
  },

  setFollowDistance: (value) => {
    const followDistance = Math.min(8, Math.max(0.5, Math.round(value * 10) / 10));
    storageSet(FOLLOW_KEY, String(followDistance));
    set({ followDistance });
    return wsService.send({
      command: 'set_config',
      followDistance,
      maxSpeed: get().maxSpeed,
    });
  },

  bumpStream: () => set((state) => ({ streamNonce: state.streamNonce + 1 })),
  setPhoneLocation: (lat, lng) => set({ phoneLocation: { lat, lng } }),
  updateTelemetry: (data) => set((state) => ({ ...state, ...data })),
  startDemoMode: () => {
    void import('@/lib/demo').then(({ startDemo }) => startDemo());
  },
  stopDemoMode: (resumeDiscovery = true) => {
    void import('@/lib/demo').then(({ stopDemo }) => {
      stopDemo(true);
      if (resumeDiscovery) get().rediscover();
    });
  },

  init: () => {
    const last = storageGet('arbor.lastWsUrl');
    if (last) storageSet('arbor.lastWsUrl', migrateControlUrl(last));
    bindStoreToLink();
    wsService.start(get().preferredUrl);
  },
}));
