import {
  BACKOFF_BASE_MS,
  BACKOFF_CAP_MS,
  COMMAND_TIMEOUT_MS,
  HEARTBEAT_MS,
  LINK_STALE_MS,
  PROBE_TIMEOUT_MS,
  backoffDelay,
  decideCommand,
  commandLabel,
  isLinkStale,
  DEFAULT_WS_URLS,
  orderEndpoints,
  reduceConnection,
  resolveInFlight,
  shouldWatchCommand,
  type CommandResult,
  type ConnectionPhase,
  type LinkSnapshot,
} from '@/lib/connection';

const LAST_WS_KEY = 'arbor.lastWsUrl';
const OPEN = 1;

export interface RobotSocket {
  readyState: number;
  onopen: ((ev?: unknown) => void) | null;
  onclose: ((ev?: unknown) => void) | null;
  onerror: ((ev?: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  send(data: string): void;
  close(): void;
  addEventListener(type: string, listener: (ev?: unknown) => void): void;
  removeEventListener(type: string, listener: (ev?: unknown) => void): void;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface WebSocketServiceOptions {
  endpoints?: readonly string[];
  storage?: KeyValueStore;
  createSocket?: (url: string) => RobotSocket;
  random?: () => number;
  now?: () => number;
  online?: () => boolean;
  probeTimeoutMs?: number;
  connectTimeoutMs?: number;
  heartbeatMs?: number;
  staleMs?: number;
  commandTimeoutMs?: number;
}

type MessageHandler = (data: unknown) => void;
type CommandListener = (result: CommandResult) => void;
type StatusListener = (snap: LinkSnapshot) => void;

function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, value),
    removeItem: (key) => map.delete(key),
  };
}

function browserStore(): KeyValueStore {
  if (typeof localStorage === 'undefined') return memoryStore();
  return localStorage;
}

interface ProbeWinner {
  url: string;
  socket: RobotSocket;
}

export class WebSocketService {
  private readonly endpoints: readonly string[];
  private readonly storage: KeyValueStore;
  private readonly createSocket: (url: string) => RobotSocket;
  private readonly random: () => number;
  private readonly now: () => number;
  private readonly online: () => boolean;
  private readonly probeTimeoutMs: number;
  private readonly connectTimeoutMs: number;
  private readonly heartbeatMs: number;
  private readonly staleMs: number;
  private readonly commandTimeoutMs: number;
  /** If this returns true, send() does not touch the socket. Used by in-app demo mode. */
  interceptSend?: (payload: unknown) => boolean;

  private ws: RobotSocket | null = null;
  private phase: ConnectionPhase = 'offline';
  private url: string | null = null;
  private targetUrl: string | null = null;
  private lastKnown: string | null = null;
  private preferred: string | null = null;
  private attempt = 0;
  private latencyMs: number | null = null;
  private lastError: string | null = null;
  private estopQueued = false;
  private generation = 0;
  private started = false;
  private lastRxAt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private heartTimer: ReturnType<typeof setInterval> | null = null;
  private connectTimer: ReturnType<typeof setTimeout> | null = null;
  private watchTimer: ReturnType<typeof setTimeout> | null = null;
  private estopBurst: ReturnType<typeof setTimeout>[] = [];
  private controllers: AbortController[] = [];
  private handlers = new Set<MessageHandler>();
  private listeners = new Set<StatusListener>();
  private commandListeners = new Set<CommandListener>();
  private inflight: { command: string; sentAt: number; ack: boolean } | null = null;

  constructor(options: WebSocketServiceOptions = {}) {
    this.endpoints = options.endpoints ?? DEFAULT_WS_URLS;
    this.storage = options.storage ?? browserStore();
    this.createSocket = options.createSocket ?? ((url) => new WebSocket(url) as unknown as RobotSocket);
    this.random = options.random ?? Math.random;
    this.now = options.now ?? Date.now;
    this.online = options.online ?? (() => (typeof navigator === 'undefined' ? true : navigator.onLine));
    this.probeTimeoutMs = options.probeTimeoutMs ?? PROBE_TIMEOUT_MS;
    this.connectTimeoutMs = options.connectTimeoutMs ?? PROBE_TIMEOUT_MS;
    this.heartbeatMs = options.heartbeatMs ?? HEARTBEAT_MS;
    this.staleMs = options.staleMs ?? LINK_STALE_MS;
    this.commandTimeoutMs = options.commandTimeoutMs ?? COMMAND_TIMEOUT_MS;
    this.lastKnown = this.storage.getItem(LAST_WS_KEY);
  }

  start(preferred?: string | null) {
    if (preferred) this.preferred = preferred;
    if (this.started) {
      this.rediscover(preferred);
      return;
    }
    this.started = true;
    const online = this.isOnline();
    this.phase = reduceConnection(this.phase, { type: 'start', online });
    this.emit();
    if (!online) return;
    this.beginDiscovery();
  }

  rediscover(preferred?: string | null) {
    if (preferred) this.preferred = preferred;
    this.attempt = 0;
    this.lastError = null;
    if (!this.isOnline()) {
      this.phase = reduceConnection(this.phase, { type: 'offline' });
      this.emit();
      return;
    }
    this.beginDiscovery();
  }

  /** Dial one endpoint and keep it if it wins, instead of racing the whole list. */
  prefer(url: string) {
    this.preferred = url;
    this.attempt = 0;
    this.lastError = null;
    if (!this.isOnline()) {
      this.phase = reduceConnection(this.phase, { type: 'offline' });
      this.targetUrl = url;
      this.emit();
      return;
    }
    this.dial(url);
  }

  disconnect() {
    this.generation += 1;
    this.clearRetry();
    this.clearConnectTimer();
    this.abortProbes();
    this.closeSocket();
    this.phase = reduceConnection(this.phase, { type: 'offline' });
    this.targetUrl = null;
    this.emit();
  }

  send(payload: unknown): CommandResult {
    if (this.interceptSend?.(payload)) {
      return { ok: true, command: commandLabel(payload) };
    }
    const socketOpen = this.ws?.readyState === OPEN && this.phase === 'connected';
    const decision = decideCommand(socketOpen, payload);
    const command = commandLabel(payload);

    if (decision.action === 'reject') {
      return { ok: false, reason: 'offline', command };
    }

    if (decision.action === 'queue') {
      this.estopQueued = true;
      this.emit();
      return { ok: false, reason: 'queued', queued: true, command };
    }

    if (decision.action === 'send_and_hold') {
      this.estopQueued = true;
      const sent = this.transmit(payload);
      this.emit();
      if (!sent) return { ok: false, reason: 'closed', queued: true, command };
      return { ok: true, queued: true, command };
    }

    const sent = this.transmit(payload);
    if (!sent) return { ok: false, reason: 'closed', command };
    if (shouldWatchCommand(payload)) this.watch(command);
    return { ok: true, command };
  }

  clearEstop() {
    this.estopQueued = false;
    this.clearBurst();
    this.emit();
  }

  onForeground() {
    const online = this.isOnline();
    if (this.phase === 'connected') {
      if (isLinkStale(this.now(), this.lastRxAt, this.staleMs)) {
        this.failLink('Stale after resume');
      } else {
        this.transmit({ command: 'ping', t: this.now() });
      }
      return;
    }
    if (this.phase === 'discovering' || this.phase === 'connecting') return;
    if (!online) {
      this.phase = reduceConnection(this.phase, { type: 'offline' });
      this.emit();
      return;
    }
    this.attempt = 0;
    this.clearRetry();
    this.phase = reduceConnection(this.phase, { type: 'foreground', online: true });
    this.emit();
    if (this.lastKnown) this.dial(this.lastKnown);
    else this.beginDiscovery();
  }

  onNetworkOffline() {
    this.generation += 1;
    this.clearRetry();
    this.clearConnectTimer();
    this.abortProbes();
    this.closeSocket();
    this.failInFlight('lost');
    this.lastError = 'Network offline';
    this.phase = reduceConnection(this.phase, { type: 'offline' });
    this.emit();
  }

  onNetworkOnline() {
    if (this.phase === 'connected' || this.phase === 'connecting' || this.phase === 'discovering') return;
    this.attempt = 0;
    this.lastError = null;
    this.phase = reduceConnection(this.phase, { type: 'online' });
    this.emit();
    this.beginDiscovery();
  }

  addHandler(handler: MessageHandler) {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  subscribe(listener: StatusListener) {
    this.listeners.add(listener);
    listener(this.snapshot());
    return () => this.listeners.delete(listener);
  }

  onCommand(listener: CommandListener) {
    this.commandListeners.add(listener);
    return () => this.commandListeners.delete(listener);
  }

  snapshot(): LinkSnapshot {
    return {
      phase: this.phase,
      url: this.url,
      targetUrl: this.targetUrl,
      lastKnown: this.lastKnown,
      latencyMs: this.latencyMs,
      attempt: this.attempt,
      lastError: this.lastError,
      estopQueued: this.estopQueued,
    };
  }

  private isOnline() {
    return this.online();
  }

  private beginDiscovery() {
    this.generation += 1;
    const generation = this.generation;
    this.clearRetry();
    this.clearConnectTimer();
    this.abortProbes();
    this.closeSocket();
    this.targetUrl = this.preferred ?? this.lastKnown;
    this.phase = reduceConnection(this.phase, { type: 'discover' });
    this.emit();

    const endpoints = orderEndpoints(this.preferred, this.lastKnown, this.endpoints);
    const controllers = endpoints.map(() => new AbortController());
    this.controllers = controllers;

    void this.race(endpoints, controllers, generation);
  }

  private async race(endpoints: string[], controllers: AbortController[], generation: number) {
    try {
      const winner = await Promise.any(
        endpoints.map((url, index) => this.probe(url, controllers[index]!.signal)),
      );
      if (generation !== this.generation) {
        this.safeClose(winner.socket);
        return;
      }
      controllers.forEach((controller, index) => {
        if (endpoints[index] !== winner.url) controller.abort();
      });
      this.controllers = [];
      this.adopt(winner.socket, winner.url);
    } catch {
      if (generation !== this.generation) return;
      this.controllers = [];
      const online = this.isOnline();
      this.lastError = 'No robot endpoint responded';
      this.phase = reduceConnection(this.phase, { type: 'discovery_failed', online });
      this.emit();
      if (online) this.scheduleRetry('discover');
    }
  }

  private probe(url: string, signal: AbortSignal): Promise<ProbeWinner> {
    return new Promise((resolve, reject) => {
      if (signal.aborted) {
        reject(new Error('aborted'));
        return;
      }
      let socket: RobotSocket;
      try {
        socket = this.createSocket(url);
      } catch (error) {
        reject(error instanceof Error ? error : new Error('socket'));
        return;
      }

      let settled = false;
      const fail = (error: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        this.safeClose(socket);
        reject(error);
      };
      const succeed = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve({ url, socket });
      };
      const onOpen = () => succeed();
      const onError = () => fail(new Error(`Failed to connect to ${url}`));
      const onClose = () => fail(new Error(`Closed before open ${url}`));
      const onAbort = () => fail(new Error('aborted'));
      const timer = setTimeout(() => fail(new Error(`Timeout connecting to ${url}`)), this.probeTimeoutMs);
      const cleanup = () => {
        clearTimeout(timer);
        socket.removeEventListener('open', onOpen);
        socket.removeEventListener('error', onError);
        socket.removeEventListener('close', onClose);
        signal.removeEventListener('abort', onAbort);
      };

      socket.addEventListener('open', onOpen);
      socket.addEventListener('error', onError);
      socket.addEventListener('close', onClose);
      signal.addEventListener('abort', onAbort);
    });
  }

  private dial(url: string) {
    this.generation += 1;
    const generation = this.generation;
    this.clearRetry();
    this.clearConnectTimer();
    this.abortProbes();
    this.closeSocket();
    this.targetUrl = url;
    this.phase = reduceConnection(this.phase, { type: 'dial' });
    this.emit();

    let socket: RobotSocket;
    try {
      socket = this.createSocket(url);
    } catch {
      this.lastError = 'Could not open a socket';
      this.phase = reduceConnection(this.phase, { type: 'discovery_failed', online: this.isOnline() });
      this.emit();
      if (this.isOnline()) this.scheduleRetry('discover');
      return;
    }

    this.ws = socket;
    this.attach(socket, url, generation);
    this.connectTimer = setTimeout(() => {
      if (generation !== this.generation) return;
      if (socket.readyState === OPEN) return;
      this.lastError = 'Connect timed out';
      this.closeSocket();
      const online = this.isOnline();
      this.phase = reduceConnection(this.phase, { type: 'discovery_failed', online });
      this.emit();
      if (online) this.scheduleRetry(this.nextDirectUrl() ? 'direct' : 'discover');
    }, this.connectTimeoutMs);
  }

  private adopt(socket: RobotSocket, url: string) {
    this.closeSocket();
    this.clearConnectTimer();
    this.ws = socket;
    this.remember(url);
    this.attach(socket, url, this.generation);
    if (socket.readyState === OPEN) this.handleOpen();
  }

  private attach(socket: RobotSocket, url: string, generation: number) {
    socket.onopen = () => {
      if (this.ws !== socket || generation !== this.generation) return;
      this.clearConnectTimer();
      this.remember(url);
      this.handleOpen();
    };
    socket.onmessage = (event) => {
      if (this.ws !== socket) return;
      this.handleMessage(event.data);
    };
    socket.onerror = () => {
      if (this.ws !== socket) return;
      this.lastError = 'Socket error';
    };
    socket.onclose = () => {
      if (this.ws !== socket) return;
      this.ws = null;
      this.stopHeartbeat();
      this.clearBurst();
      this.clearConnectTimer();
      this.failInFlight('lost');
      const online = this.isOnline();
      this.phase = reduceConnection(this.phase, { type: 'drop', online });
      this.emit();
      if (online) this.scheduleRetry(this.nextDirectUrl() ? 'direct' : 'discover');
    };
  }

  private handleOpen() {
    this.attempt = 0;
    this.lastError = null;
    this.lastRxAt = this.now();
    this.phase = reduceConnection(this.phase, { type: 'open' });
    this.emit();
    this.startHeartbeat();
    this.flushEstop();
  }

  private remember(url: string) {
    this.url = url;
    this.targetUrl = url;
    this.lastKnown = url;
    this.preferred = url;
    try {
      this.storage.setItem(LAST_WS_KEY, url);
    } catch {
      /* ignore quota / private mode */
    }
  }

  private handleMessage(raw: unknown) {
    this.lastRxAt = this.now();
    if (this.inflight) this.inflight.ack = true;
    let data: unknown = raw;
    if (typeof raw === 'string') {
      try {
        data = JSON.parse(raw);
      } catch {
        return;
      }
    }
    if (!data || typeof data !== 'object') return;
    const message = data as Record<string, unknown>;

    if (message.type === 'pong' || message.command === 'pong') {
      const stamp = typeof message.t === 'number' ? message.t : null;
      // A pong without the stamp we sent is not a measurement.
      if (stamp != null) this.latencyMs = Math.max(0, this.now() - stamp);
      this.noteAck(message);
      this.evaluateInFlight();
      this.emit();
      return;
    }
    if (message.type === 'ping') return;
    if (message.type === 'ack' || message.ack != null) {
      this.noteAck(message);
      this.evaluateInFlight();
      return;
    }

    this.evaluateInFlight();
    for (const handler of this.handlers) handler(data);
  }

  private noteAck(message: Record<string, unknown>) {
    if (!this.inflight) return;
    const ack = message.ack ?? message.command;
    if (ack == null || ack === this.inflight.command || message.type === 'ack') {
      this.inflight.ack = true;
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartTimer = setInterval(() => {
      if (!this.ws || this.ws.readyState !== OPEN) return;
      const now = this.now();
      if (isLinkStale(now, this.lastRxAt, this.staleMs)) {
        this.failLink('Heartbeat timed out');
        return;
      }
      this.transmit({ command: 'ping', t: now });
    }, this.heartbeatMs);
  }

  private failLink(reason: string) {
    this.lastError = reason;
    this.failInFlight('timeout');
    this.closeSocket();
    const online = this.isOnline();
    this.phase = reduceConnection('connected', { type: 'drop', online });
    this.emit();
    if (online) this.scheduleRetry(this.nextDirectUrl() ? 'direct' : 'discover');
  }

  private nextDirectUrl(): string | null {
    return this.targetUrl ?? this.preferred ?? this.lastKnown;
  }

  private scheduleRetry(mode: 'direct' | 'discover') {
    this.clearRetry();
    const resolved = mode === 'direct' && this.attempt >= 2 ? 'discover' : mode;
    const delay = backoffDelay(this.attempt, this.random, BACKOFF_BASE_MS, BACKOFF_CAP_MS);
    this.attempt += 1;
    this.emit();
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (!this.isOnline()) {
        this.phase = reduceConnection(this.phase, { type: 'offline' });
        this.emit();
        return;
      }
      const direct = this.nextDirectUrl();
      if (resolved === 'direct' && direct) this.dial(direct);
      else this.beginDiscovery();
    }, delay);
  }

  private flushEstop() {
    if (!this.estopQueued) return;
    this.transmit({ command: 'emergency_stop' });
    this.clearBurst();
    this.estopBurst = [150, 400, 900].map((delay) =>
      setTimeout(() => {
        if (this.estopQueued && this.ws?.readyState === OPEN) {
          this.transmit({ command: 'emergency_stop' });
        }
      }, delay),
    );
  }

  private watch(command: string) {
    this.inflight = { command, sentAt: this.now(), ack: false };
    this.armWatchdog();
  }

  private armWatchdog() {
    if (this.watchTimer) clearTimeout(this.watchTimer);
    if (!this.inflight) return;
    const remaining = Math.max(0, this.commandTimeoutMs - (this.now() - this.inflight.sentAt));
    this.watchTimer = setTimeout(() => this.evaluateInFlight(), remaining);
  }

  private evaluateInFlight() {
    if (!this.inflight) return;
    const status = resolveInFlight({
      sentAt: this.inflight.sentAt,
      now: this.now(),
      lastRxAt: this.lastRxAt,
      ack: this.inflight.ack,
      socketOpen: this.ws?.readyState === OPEN && this.phase === 'connected',
      timeoutMs: this.commandTimeoutMs,
    });
    if (status === 'pending') {
      this.armWatchdog();
      return;
    }
    const command = this.inflight.command;
    this.inflight = null;
    if (this.watchTimer) {
      clearTimeout(this.watchTimer);
      this.watchTimer = null;
    }
    if (status === 'timeout') this.emitCommand({ ok: false, reason: 'timeout', command });
    else if (status === 'lost') this.emitCommand({ ok: false, reason: 'lost', command });
  }

  private failInFlight(reason: 'lost' | 'timeout') {
    if (!this.inflight) return;
    const command = this.inflight.command;
    this.inflight = null;
    if (this.watchTimer) {
      clearTimeout(this.watchTimer);
      this.watchTimer = null;
    }
    this.emitCommand({ ok: false, reason, command });
  }

  private transmit(payload: unknown): boolean {
    if (!this.ws || this.ws.readyState !== OPEN) return false;
    try {
      this.ws.send(JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  private closeSocket() {
    const socket = this.ws;
    if (!socket) return;
    this.ws = null;
    socket.onopen = null;
    socket.onclose = null;
    socket.onerror = null;
    socket.onmessage = null;
    this.stopHeartbeat();
    this.clearBurst();
    this.safeClose(socket);
  }

  private safeClose(socket: RobotSocket) {
    try {
      socket.close();
    } catch {
      /* already closed */
    }
  }

  private abortProbes() {
    for (const controller of this.controllers) controller.abort();
    this.controllers = [];
  }

  private clearRetry() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  private clearConnectTimer() {
    if (this.connectTimer) clearTimeout(this.connectTimer);
    this.connectTimer = null;
  }

  private stopHeartbeat() {
    if (this.heartTimer) clearInterval(this.heartTimer);
    this.heartTimer = null;
  }

  private clearBurst() {
    for (const timer of this.estopBurst) clearTimeout(timer);
    this.estopBurst = [];
  }

  private emit() {
    const snap = this.snapshot();
    for (const listener of this.listeners) listener(snap);
  }

  private emitCommand(result: CommandResult) {
    for (const listener of this.commandListeners) listener(result);
  }
}

export const wsService = new WebSocketService();
