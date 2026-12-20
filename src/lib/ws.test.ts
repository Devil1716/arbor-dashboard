import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CommandResult } from '@/lib/connection';
import { WebSocketService, type KeyValueStore, type RobotSocket } from '@/lib/ws';

class FakeSocket implements RobotSocket {
  static instances: FakeSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  closeCount = 0;
  onopen: ((ev?: unknown) => void) | null = null;
  onclose: ((ev?: unknown) => void) | null = null;
  onerror: ((ev?: unknown) => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  private listeners = new Map<string, Set<(ev?: unknown) => void>>();

  url: string;

  constructor(url: string) {
    this.url = url;
    FakeSocket.instances.push(this);
  }

  addEventListener(type: string, listener: (ev?: unknown) => void) {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(listener);
  }

  removeEventListener(type: string, listener: (ev?: unknown) => void) {
    this.listeners.get(type)?.delete(listener);
  }

  open() {
    this.readyState = 1;
    this.onopen?.();
    this.listeners.get('open')?.forEach((fn) => fn());
  }

  close() {
    if (this.readyState === 3) return;
    this.closeCount += 1;
    this.readyState = 3;
    const onclose = this.onclose;
    this.onclose = null;
    onclose?.();
    const listeners = this.listeners.get('close');
    this.listeners.delete('close');
    listeners?.forEach((fn) => fn());
  }

  send(data: string) {
    this.sent.push(data);
  }

  receive(data: unknown) {
    const payload = typeof data === 'string' ? data : JSON.stringify(data);
    this.onmessage?.({ data: payload });
  }
}

function memory(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  };
}

function createService(storage = memory(), online = () => true) {
  return new WebSocketService({
    storage,
    createSocket: (url) => new FakeSocket(url),
    random: () => 0.5,
    online,
    endpoints: ['ws://arbor.local:9095', 'ws://raspberrypi.local:9095', 'ws://192.168.4.1:9095'],
  });
}

describe('websocket link', () => {
  beforeEach(() => {
    FakeSocket.instances = [];
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('adopts the winning discovery socket and closes the losers', async () => {
    const service = createService();
    service.start();
    expect(FakeSocket.instances.map((socket) => socket.url)).toEqual([
      'ws://arbor.local:9095',
      'ws://raspberrypi.local:9095',
      'ws://192.168.4.1:9095',
    ]);

    const winner = FakeSocket.instances[1]!;
    winner.open();
    await vi.advanceTimersByTimeAsync(0);

    expect(service.snapshot().phase).toBe('connected');
    expect(service.snapshot().url).toBe(winner.url);
    expect(winner.closeCount).toBe(0);
    expect(winner.readyState).toBe(1);
    expect(FakeSocket.instances.filter((socket) => socket !== winner).every((socket) => socket.closeCount > 0)).toBe(true);
  });

  it('tries the last known endpoint before the built-in list', () => {
    const storage = memory();
    storage.setItem('arbor.lastWsUrl', 'ws://10.0.0.8:9090');
    const service = createService(storage);
    service.start();
    expect(FakeSocket.instances[0]?.url).toBe('ws://10.0.0.8:9090');
  });

  it('rejects drive commands until the link is up and flushes a queued stop', async () => {
    const service = createService();
    service.start();
    expect(service.send({ left: 20, right: 20 })).toMatchObject({ ok: false, reason: 'offline', command: 'drive' });
    expect(FakeSocket.instances.every((socket) => socket.sent.length === 0)).toBe(true);

    const queued = service.send({ command: 'emergency_stop' });
    expect(queued).toMatchObject({ ok: false, reason: 'queued', queued: true });
    expect(service.snapshot().estopQueued).toBe(true);

    const winner = FakeSocket.instances[0]!;
    winner.open();
    await vi.advanceTimersByTimeAsync(0);
    const payloads = winner.sent.map((body) => JSON.parse(body) as { command?: string });
    expect(payloads.some((payload) => payload.command === 'emergency_stop')).toBe(true);

    service.clearEstop();
    expect(service.snapshot().estopQueued).toBe(false);
  });

  it('records pong latency and reconnects when the heartbeat goes quiet', async () => {
    const service = createService();
    service.start('ws://10.0.0.5:9090');
    const socket = FakeSocket.instances[0]!;
    socket.open();
    await vi.advanceTimersByTimeAsync(0);
    expect(service.snapshot().phase).toBe('connected');

    await vi.advanceTimersByTimeAsync(2000);
    const ping = JSON.parse(socket.sent.at(-1)!) as { command: string; t: number };
    expect(ping.command).toBe('ping');
    await vi.advanceTimersByTimeAsync(40);
    socket.receive({ type: 'pong', t: ping.t });
    expect(service.snapshot().latencyMs).toBe(40);

    socket.receive({ battery: 86 });
    expect(service.snapshot().latencyMs).toBe(40);

    await vi.advanceTimersByTimeAsync(8000);
    expect(service.snapshot().phase).toBe('reconnecting');
    expect(service.snapshot().lastError).toBe('Heartbeat timed out');
  });

  it('leaves latency unknown when the robot never answers ping', async () => {
    const service = createService();
    service.start('ws://10.0.0.5:9095');
    const socket = FakeSocket.instances[0]!;
    socket.open();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(2000);
    socket.receive({ battery: 86 });
    expect(service.snapshot().latencyMs).toBeNull();
  });

  it('times out a command on a silent socket and clears it when telemetry resumes', async () => {
    const service = createService();
    const results: CommandResult[] = [];
    service.onCommand((result) => results.push(result));
    service.start('ws://10.0.0.5:9090');
    const socket = FakeSocket.instances[0]!;
    socket.open();
    await vi.advanceTimersByTimeAsync(0);

    expect(service.send({ command: 'set_mode', mode: 'MANUAL' }).ok).toBe(true);
    await vi.advanceTimersByTimeAsync(3500);
    expect(results.at(-1)).toMatchObject({ ok: false, reason: 'timeout', command: 'set_mode' });

    results.length = 0;
    service.send({ command: 'LOCK_FACE' });
    socket.receive({ battery: 80 });
    await vi.advanceTimersByTimeAsync(3500);
    expect(results).toEqual([]);
  });

  it('dials a chosen endpoint directly and pauses while offline', async () => {
    let online = true;
    const service = createService(memory(), () => online);
    service.start();
    FakeSocket.instances[0]?.open();
    await vi.advanceTimersByTimeAsync(0);

    service.prefer('ws://192.168.1.9:9090');
    const dialed = FakeSocket.instances.at(-1)!;
    expect(dialed.url).toBe('ws://192.168.1.9:9090');
    expect(service.snapshot().phase).toBe('connecting');
    dialed.open();
    await vi.advanceTimersByTimeAsync(0);
    expect(service.snapshot().phase).toBe('connected');
    expect(service.snapshot().url).toBe('ws://192.168.1.9:9090');

    online = false;
    service.onNetworkOffline();
    expect(service.snapshot().phase).toBe('offline');
    const count = FakeSocket.instances.length;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(FakeSocket.instances.length).toBe(count);

    online = true;
    service.onNetworkOnline();
    expect(service.snapshot().phase).toBe('discovering');
  });

  it('reports a lost command when the socket drops', async () => {
    const service = createService();
    const results: CommandResult[] = [];
    service.onCommand((result) => results.push(result));
    service.start('ws://10.0.0.5:9090');
    const socket = FakeSocket.instances[0]!;
    socket.open();
    await vi.advanceTimersByTimeAsync(0);
    service.send({ command: 'UNLOCK_TARGET' });
    socket.close();
    expect(results.some((result) => result.reason === 'lost' && result.command === 'UNLOCK_TARGET')).toBe(true);
    expect(service.snapshot().phase).toBe('reconnecting');
  });
});
