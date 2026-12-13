export type WifiStrength = 'Strong' | 'Medium' | 'Weak' | 'Disconnected';

export interface TelemetryPatch {
  battery?: number;
  wifiStrength?: WifiStrength;
  ultrasonics?: { front: number; rear: number; left: number; right: number };
  imu?: { roll: number; pitch: number; yaw: number };
  motors?: { left: number; right: number };
  cpuUsage?: number;
  ramUsage?: number;
  temperature?: number;
  uptime?: string;
  robotLocation?: { lat: number; lng: number };
  ros2Agents?: {
    navigator: number;
    hazard: number;
    social: number;
    activeWinner: string;
  };
}

const WIFI: readonly WifiStrength[] = ['Strong', 'Medium', 'Weak', 'Disconnected'];

export function formatUptime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return [hours, minutes, seconds].map((n) => n.toString().padStart(2, '0')).join(':');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function readVec3(value: unknown, keys: [string, string, string]): { roll: number; pitch: number; yaw: number } | { front: number; rear: number; left: number; right: number } | null {
  const record = asRecord(value);
  if (!record) return null;
  const a = asNumber(record[keys[0]]);
  const b = asNumber(record[keys[1]]);
  const c = asNumber(record[keys[2]]);
  if (a == null || b == null || c == null) return null;
  return { [keys[0]]: a, [keys[1]]: b, [keys[2]]: c } as { roll: number; pitch: number; yaw: number };
}

function readUltrasonics(value: unknown): TelemetryPatch['ultrasonics'] | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  const front = asNumber(record.front);
  const rear = asNumber(record.rear);
  const left = asNumber(record.left);
  const right = asNumber(record.right);
  if (front == null || rear == null || left == null || right == null) return undefined;
  return { front, rear, left, right };
}

function readLatLng(value: unknown): { lat: number; lng: number } | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  const lat = asNumber(record.lat);
  const lng = asNumber(record.lng) ?? asNumber(record.lon);
  if (lat == null || lng == null) return undefined;
  return { lat, lng };
}

function readAgents(value: unknown): TelemetryPatch['ros2Agents'] | undefined {
  const record = asRecord(value);
  if (!record) return undefined;
  const navigator = asNumber(record.navigator);
  const hazard = asNumber(record.hazard);
  const social = asNumber(record.social);
  const activeWinner = record.activeWinner;
  if (navigator == null || hazard == null || social == null || typeof activeWinner !== 'string') return undefined;
  return { navigator, hazard, social, activeWinner };
}

export function parseTelemetry(data: unknown): TelemetryPatch | null {
  const root = asRecord(data);
  if (!root) return null;
  if (root.type === 'ping' || root.type === 'pong' || root.type === 'ack') return null;

  const nested = root.type === 'telemetry' ? asRecord(root.data) : null;
  const payload = nested ?? root;
  const patch: TelemetryPatch = {};

  const battery = asNumber(payload.battery);
  if (battery != null) patch.battery = battery;

  if (typeof payload.wifiStrength === 'string' && WIFI.includes(payload.wifiStrength as WifiStrength)) {
    patch.wifiStrength = payload.wifiStrength as WifiStrength;
  }

  const ultrasonics = readUltrasonics(payload.ultrasonics);
  if (ultrasonics) patch.ultrasonics = ultrasonics;

  const imu = readVec3(payload.imu, ['roll', 'pitch', 'yaw']);
  if (imu && 'roll' in imu) patch.imu = imu;

  const motors = asRecord(payload.motors);
  if (motors) {
    const left = asNumber(motors.left);
    const right = asNumber(motors.right);
    if (left != null && right != null) patch.motors = { left, right };
  }

  const cpu = asNumber(payload.cpuUsage);
  const ram = asNumber(payload.ramUsage);
  const temperature = asNumber(payload.temperature);
  if (cpu != null) patch.cpuUsage = cpu;
  if (ram != null) patch.ramUsage = ram;
  if (temperature != null) patch.temperature = temperature;
  if (typeof payload.uptime === 'string') patch.uptime = payload.uptime;

  const system = asRecord(payload.system);
  if (system) {
    const cpuPercent = asNumber(system.cpu_percent);
    const ramPercent = asNumber(system.ram_percent);
    const tempC = asNumber(system.temperature_c);
    const uptimeSeconds = asNumber(system.uptime_seconds);
    if (cpuPercent != null) patch.cpuUsage = cpuPercent;
    if (ramPercent != null) patch.ramUsage = ramPercent;
    if (tempC != null) patch.temperature = tempC;
    if (uptimeSeconds != null) patch.uptime = formatUptime(uptimeSeconds);
  }

  const location = readLatLng(payload.robotLocation) ?? readLatLng(payload.location) ?? readLatLng(payload.gps);
  if (location) patch.robotLocation = location;

  const agents = readAgents(payload.ros2Agents);
  if (agents) patch.ros2Agents = agents;

  return Object.keys(patch).length > 0 ? patch : null;
}

export function createBatcher<T extends object>(
  intervalMs: number,
  flush: (value: T) => void,
  schedule: (fn: () => void, ms: number) => ReturnType<typeof setTimeout> = setTimeout,
  cancel: (id: ReturnType<typeof setTimeout>) => void = clearTimeout,
) {
  let pending: T | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  return {
    push(value: T) {
      pending = pending ? { ...pending, ...value } : { ...value };
      if (timer == null) {
        timer = schedule(() => {
          timer = null;
          const next = pending;
          pending = null;
          if (next) flush(next);
        }, intervalMs);
      }
    },
    dispose() {
      if (timer != null) cancel(timer);
      timer = null;
      pending = null;
    },
  };
}
