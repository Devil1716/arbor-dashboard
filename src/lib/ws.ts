type MessageHandler = (data: unknown) => void;

export class WebSocketService {
  private ws: WebSocket | null = null;
  public url: string | null = null; // Exposed to read current active URL
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private handlers: Set<MessageHandler> = new Set();
  
  public onStatusChange?: (connected: boolean) => void;
  public onDiscoveryComplete?: (activeWsUrl: string) => void;
  public onDiscoveryFailed?: () => void;
  /** If this returns true, send() does not touch the socket. Used by in-app demo mode. */
  public interceptSend?: (payload: unknown) => boolean;
  
  private discoveryAbortControllers: AbortController[] = [];

  /**
   * Races multiple WebSocket URLs to find the first one that connects.
   */
  public async discoverAndConnect(customUrl?: string | null) {
    this.disconnect();
    
    // Standard list of endpoints to race against
    const endpointsToTry = [
      'ws://arbor.local:9090',
      'ws://raspberrypi.local:9090',
      'ws://192.168.4.1:9090'
    ];
    
    if (customUrl && !endpointsToTry.includes(customUrl)) {
      endpointsToTry.unshift(customUrl);
    }

    console.log('Starting Auto-Discovery across endpoints:', endpointsToTry);
    
    // Create new abort controllers for this discovery race
    this.discoveryAbortControllers = endpointsToTry.map(() => new AbortController());

    try {
      const winnerUrl = await Promise.any(
        endpointsToTry.map((url, index) => this.tryConnect(url, this.discoveryAbortControllers[index].signal))
      );
      
      console.log(`Auto-Discovery Success! Winner: ${winnerUrl}`);
      
      // Cancel all other pending connection attempts
      this.discoveryAbortControllers.forEach(controller => controller.abort());
      this.discoveryAbortControllers = [];
      
      // Connect permanently to the winner
      this.url = winnerUrl;
      this.onDiscoveryComplete?.(winnerUrl);
      this.initWs();
      
    } catch (e) {
      console.error('Auto-Discovery failed on all endpoints. Re-trying in 5s...', e);
      this.onDiscoveryFailed?.();
      this.reconnectTimer = setTimeout(() => this.discoverAndConnect(customUrl), 5000);
    }
  }

  private tryConnect(url: string, signal: AbortSignal): Promise<string> {
    return new Promise((resolve, reject) => {
      if (signal.aborted) return reject(new Error('Aborted'));
      
      let socket: WebSocket;
      try {
        socket = new WebSocket(url);
      } catch (err) {
        return reject(err);
      }

      const onOpen = () => {
        cleanup();
        socket.close(); // Close the probe socket
        resolve(url);
      };

      const onError = () => {
        cleanup();
        reject(new Error(`Failed to connect to ${url}`));
      };

      const onAbort = () => {
        cleanup();
        socket.close();
        reject(new Error('Aborted'));
      };

      const cleanup = () => {
        socket.removeEventListener('open', onOpen);
        socket.removeEventListener('error', onError);
        signal.removeEventListener('abort', onAbort);
      };

      socket.addEventListener('open', onOpen);
      socket.addEventListener('error', onError);
      signal.addEventListener('abort', onAbort);
      
      // Probe timeout: 3 seconds
      setTimeout(() => {
        if (socket.readyState !== WebSocket.OPEN) {
          cleanup();
          socket.close();
          reject(new Error(`Timeout connecting to ${url}`));
        }
      }, 3000);
    });
  }

  public connect(url: string) {
    if (this.url === url && this.ws?.readyState === WebSocket.OPEN) return;
    
    this.disconnect();
    this.url = url;
    this.initWs();
  }

  private initWs() {
    if (!this.url) return;

    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = () => {
        console.log('WebSocket Connected to', this.url);
        this.onStatusChange?.(true);
        if (this.reconnectTimer) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = null;
        }
      };

      this.ws.onclose = () => {
        console.log('WebSocket Disconnected');
        this.onStatusChange?.(false);
        this.ws = null;
        
        // Auto reconnect after 3 seconds
        if (this.url && !this.reconnectTimer) {
          this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.initWs();
          }, 3000);
        }
      };

      this.ws.onerror = (err) => {
        console.error('WebSocket Error:', err);
      };

      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          this.handlers.forEach(h => h(data));
        } catch {
          console.warn('Received non-JSON websocket message:', event.data);
        }
      };
    } catch (err) {
      console.error('WebSocket Init Error:', err);
    }
  }

  public disconnect() {
    this.discoveryAbortControllers.forEach(c => c.abort());
    this.discoveryAbortControllers = [];
    
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null; // Prevent auto-reconnect
      this.ws.close();
      this.ws = null;
    }
    this.url = null;
    this.onStatusChange?.(false);
  }

  public send(payload: unknown) {
    if (this.interceptSend?.(payload)) return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    } else {
      console.warn('Cannot send, WebSocket is not connected');
    }
  }

  public addHandler(handler: MessageHandler) {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }
}

export const wsService = new WebSocketService();
