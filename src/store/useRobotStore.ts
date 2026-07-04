import { create } from 'zustand';
import { Geolocation } from '@capacitor/geolocation';

export type RobotMode = 'Manual' | 'Autonomous' | 'GPS Follow' | 'BLE Follow' | 'Human Tracking'

interface RobotState {
  connected: boolean;
  battery: number;
  wifiStrength: 'Strong' | 'Medium' | 'Weak' | 'Disconnected';
  mode: RobotMode;
  emergencyStop: boolean;
  wsUrl: string | null;
  videoUrl: string | null;
  
  // Telemetry (Sensors)
  ultrasonics: { front: number, rear: number, left: number, right: number };
  imu: { roll: number, pitch: number, yaw: number };
  motors: { left: number, right: number };

  // Telemetry (System Health)
  cpuUsage: number;
  ramUsage: number;
  temperature: number;
  uptime: string;
  
  // GPS
  robotLocation: { lat: number, lng: number } | null;
  phoneLocation: { lat: number, lng: number } | null;
  gpsIntervalId: ReturnType<typeof setInterval> | null;
  
  // ROS2
  ros2Agents: {
    navigator: number;
    hazard: number;
    social: number;
    activeWinner: string;
  };

  // Actions
  setConnected: (status: boolean) => void;
  setMode: (mode: RobotMode) => void;
  setEmergencyStop: (status: boolean) => void;
  setUrls: (ws: string | null, video: string | null) => void;
  updateTelemetry: (data: Partial<RobotState>) => void;
  setPhoneLocation: (lat: number, lng: number) => void;
  init: () => void;
}

export const useRobotStore = create<RobotState>((set, get) => ({
  connected: false,
  battery: 0,
  wifiStrength: 'Disconnected',
  mode: 'Manual',
  emergencyStop: false,
  wsUrl: null,
  videoUrl: null,
  
  ultrasonics: { front: 0, rear: 0, left: 0, right: 0 },
  imu: { roll: 0, pitch: 0, yaw: 0 },
  motors: { left: 0, right: 0 },
  
  cpuUsage: 0,
  ramUsage: 0,
  temperature: 0,
  uptime: "00:00:00",
  
  robotLocation: null,
  phoneLocation: null,
  gpsIntervalId: null,
  
  ros2Agents: {
    navigator: 0,
    hazard: 0,
    social: 0,
    activeWinner: 'None',
  },

  setConnected: (status) => set({ connected: status }),
  setMode: async (mode) => {
    const currentState = get();
    set({ mode });
    
    // Clean up previous GPS interval if any
    if (currentState.gpsIntervalId) {
      clearInterval(currentState.gpsIntervalId);
      set({ gpsIntervalId: null });
    }

    // Convert friendly UI string to robot command mode
    let commandMode = 'MANUAL';
    if (mode === 'GPS Follow') commandMode = 'GPS_FOLLOW';
    if (mode === 'BLE Follow') commandMode = 'BLE_FOLLOW';
    if (mode === 'Human Tracking') commandMode = 'HUMAN_TRACKING';
    
    // If BLE Follow is selected, also send the mocked MAC address target
    if (mode === 'BLE Follow') {
      import('@/lib/ws').then(({ wsService }) => {
        wsService.send({ command: 'set_ble_target', mac: 'AA:BB:CC:11:22:33' });
      });
    }

    // If GPS Follow is selected, start tracking
    if (mode === 'GPS Follow') {
      try {
        const permissions = await Geolocation.checkPermissions();
        if (permissions.location !== 'granted') {
          await Geolocation.requestPermissions();
        }
        
        // Start 1-second interval
        const id = setInterval(async () => {
          try {
            const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true });
            get().setPhoneLocation(pos.coords.latitude, pos.coords.longitude);
            import('@/lib/ws').then(({ wsService }) => {
              wsService.send({ command: 'target_gps', lat: pos.coords.latitude, lon: pos.coords.longitude });
            });
          } catch (err) {
            console.error("GPS fetch failed", err);
          }
        }, 1000);
        
        set({ gpsIntervalId: id });
      } catch (err) {
        console.error("Failed to setup GPS tracking", err);
      }
    }

    import('@/lib/ws').then(({ wsService }) => {
      wsService.send({ command: 'set_mode', mode: commandMode });
    });
  },
  setEmergencyStop: (status) => set({ emergencyStop: status }),
  setUrls: (ws, video) => {
    set({ wsUrl: ws, videoUrl: video });
    import('@/lib/ws').then(({ wsService }) => {
      wsService.onStatusChange = (status) => set({ connected: status });
      wsService.onDiscoveryComplete = (activeWsUrl) => {
        // Derive video URL from active WS URL (e.g. ws://arbor.local:9090 -> http://arbor.local:8080/video)
        try {
          const urlObj = new URL(activeWsUrl);
          const newVideoUrl = `http://${urlObj.hostname}:8080/video`;
          set({ wsUrl: activeWsUrl, videoUrl: newVideoUrl });
        } catch (e) {
          console.error("Failed to parse winning URL", e);
        }
      };
      wsService.addHandler((data) => {
        // Handle raw payload from the prompt's structure
        if (data.battery !== undefined || data.system !== undefined || data.type === 'telemetry') {
          const payload = data.type === 'telemetry' ? data.data : data;
          
          let formattedUptime = payload.uptime || "00:00:00";
          if (payload.system?.uptime_seconds !== undefined) {
            const totalSeconds = payload.system.uptime_seconds;
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = Math.floor(totalSeconds % 60);
            formattedUptime = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
          }

          set((state) => ({ 
            ...state, 
            ...payload,
            // Map the nested system object if it exists
            ...(payload.system ? {
              cpuUsage: payload.system.cpu_percent ?? state.cpuUsage,
              ramUsage: payload.system.ram_percent ?? state.ramUsage,
              temperature: payload.system.temperature_c ?? state.temperature,
              uptime: formattedUptime,
            } : {})
          }));
        }
      });
      
      wsService.discoverAndConnect(ws);
    });
  },
  updateTelemetry: (data) => set((state) => ({ ...state, ...data })),
  setPhoneLocation: (lat: number, lng: number) => set({ phoneLocation: { lat, lng } }),
  init: () => {
    // Automatically trigger discovery using any previously saved wsUrl, or just the defaults
    get().setUrls(get().wsUrl, get().videoUrl);
  },
}))
