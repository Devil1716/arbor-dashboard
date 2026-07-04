import { create } from 'zustand'

export type RobotMode = 'Manual' | 'Autonomous' | 'GPS Follow' | 'Human Tracking'

interface RobotState {
  connected: boolean;
  battery: number;
  wifiStrength: 'Strong' | 'Medium' | 'Weak' | 'Disconnected';
  mode: RobotMode;
  emergencyStop: boolean;
  wsUrl: string | null;
  videoUrl: string | null;
  
  // Telemetry
  ultrasonics: { front: number, rear: number, left: number, right: number };
  imu: { roll: number, pitch: number, yaw: number };
  motors: { left: number, right: number };
  
  // GPS
  robotLocation: { lat: number, lng: number } | null;
  phoneLocation: { lat: number, lng: number } | null;
  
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
  
  robotLocation: null,
  phoneLocation: null,
  
  ros2Agents: {
    navigator: 0,
    hazard: 0,
    social: 0,
    activeWinner: 'None',
  },

  setConnected: (status) => set({ connected: status }),
  setMode: (mode) => set({ mode }),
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
        if (data.type === 'telemetry') {
          // If the Pi sends { type: 'telemetry', data: { battery: 80, ... } }
          set((state) => ({ ...state, ...data.data }));
        } else if (data.battery !== undefined || data.ultrasonics !== undefined) {
          // If the Pi just sends the raw state object { battery: 80, ... }
          set((state) => ({ ...state, ...data }));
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
