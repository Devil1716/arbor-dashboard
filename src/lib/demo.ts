import { DEMO_VIDEO_URL } from '@/lib/utils'
import { wsService } from '@/lib/ws'
import { useRobotStore, type RobotMode } from '@/store/useRobotStore'

const START_LAT = 12.9767
const START_LNG = 77.5713

interface DemoRuntime {
  startedAt: number
  timer: ReturnType<typeof setInterval> | null
  motors: { left: number; right: number }
  estop: boolean
  mode: string
  battery: number
}

const runtime: DemoRuntime = {
  startedAt: 0,
  timer: null,
  motors: { left: 0, right: 0 },
  estop: false,
  mode: 'MANUAL',
  battery: 78,
}

function commandModeFromUi(mode: RobotMode): string {
  if (mode === 'Autonomous') return 'AUTONOMOUS'
  if (mode === 'GPS Follow') return 'GPS_FOLLOW'
  if (mode === 'BLE Follow') return 'BLE_FOLLOW'
  if (mode === 'Human Tracking') return 'HUMAN_TRACKING'
  return 'MANUAL'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function handlePayload(payload: unknown): boolean {
  if (!isRecord(payload)) return true
  const command = payload.command
  if (command === 'STOP') {
    runtime.motors = { left: 0, right: 0 }
    useRobotStore.getState().updateTelemetry({ motors: { left: 0, right: 0 } })
    return true
  }
  if (command === 'clear_emergency_stop') {
    runtime.estop = false
    useRobotStore.getState().updateTelemetry({ emergencyStop: false })
    return true
  }
  if (command === 'emergency_stop') {
    runtime.estop = true
    runtime.motors = { left: 0, right: 0 }
    useRobotStore.getState().updateTelemetry({
      emergencyStop: true,
      motors: { left: 0, right: 0 },
    })
    return true
  }
  if (command === 'set_mode' && typeof payload.mode === 'string') {
    runtime.mode = payload.mode
    runtime.estop = false
    useRobotStore.getState().updateTelemetry({ emergencyStop: false })
    return true
  }
  if ('left' in payload || 'right' in payload) {
    if (!runtime.estop) {
      runtime.motors = {
        left: Number(payload.left ?? 0),
        right: Number(payload.right ?? 0),
      }
    }
    return true
  }
  return true
}

function tick(): void {
  const t = (Date.now() - runtime.startedAt) / 1000
  const estop = runtime.estop
  const front = estop ? 80 : Math.max(12, Math.min(200, 70 + 40 * Math.sin(t * 0.7)))
  const rear = estop ? 140 : Math.max(12, Math.min(200, 130 + 20 * Math.sin(t * 0.3)))
  const left = estop ? 60 : Math.max(12, Math.min(200, 55 + 30 * Math.cos(t * 0.5)))
  const right = estop ? 90 : Math.max(12, Math.min(200, 80 + 25 * Math.sin(t * 0.4 + 1)))
  const hazard = front < 30 ? 0.86 : 0.18
  const navigator = 0.35 + 0.25 * (0.5 + 0.5 * Math.sin(t * 0.25))
  const social = 0.1 + 0.15 * (0.5 + 0.5 * Math.cos(t * 0.2))
  if (!estop) {
    runtime.battery = Math.max(8, 78 - t / 180)
  }

  const hours = Math.floor(t / 3600)
  const minutes = Math.floor((t % 3600) / 60)
  const seconds = Math.floor(t % 60)
  const uptime = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`

  useRobotStore.getState().updateTelemetry({
    connected: true,
    battery: Math.round(runtime.battery),
    wifiStrength: 'Strong',
    ultrasonics: {
      front: Math.round(front),
      rear: Math.round(rear),
      left: Math.round(left),
      right: Math.round(right),
    },
    imu: {
      roll: Number((6 * Math.sin(t * 0.4)).toFixed(2)),
      pitch: Number((4 * Math.cos(t * 0.35)).toFixed(2)),
      yaw: Number(((42 + t * 8) % 360).toFixed(2)),
    },
    motors: { ...runtime.motors },
    ros2Agents: {
      navigator: Number(navigator.toFixed(2)),
      hazard: Number(hazard.toFixed(2)),
      social: Number(social.toFixed(2)),
      activeWinner: hazard > navigator ? 'Hazard Agent' : 'Navigator',
    },
    cpuUsage: Math.round(34 + 10 * Math.sin(t * 0.2)),
    ramUsage: Math.round(51 + 6 * Math.cos(t * 0.15)),
    temperature: Math.round(52 + 4 * Math.sin(t * 0.12)),
    uptime,
    robotLocation: {
      lat: START_LAT + 0.0004 * Math.sin(t * 0.05),
      lng: START_LNG + 0.0004 * Math.cos(t * 0.05),
    },
    phoneLocation: {
      lat: START_LAT + 0.0006,
      lng: START_LNG - 0.0005,
    },
    lastTelemetryAt: Date.now(),
  })
}

export function startDemo(): void {
  stopDemo(false)
  runtime.startedAt = Date.now()
  runtime.motors = { left: 0, right: 0 }
  runtime.estop = false
  runtime.battery = 78
  const uiMode = useRobotStore.getState().mode
  runtime.mode = commandModeFromUi(uiMode)

  wsService.disconnect()
  wsService.interceptSend = handlePayload

  useRobotStore.setState({
    demoMode: true,
    connected: true,
    connectionStatus: 'connected',
    videoUrl: DEMO_VIDEO_URL,
    emergencyStop: false,
    wifiStrength: 'Strong',
  })

  tick()
  runtime.timer = setInterval(tick, 250)
}

export function stopDemo(updateStore = true): void {
  if (runtime.timer) {
    clearInterval(runtime.timer)
    runtime.timer = null
  }
  if (wsService.interceptSend === handlePayload) {
    wsService.interceptSend = undefined
  }
  if (updateStore) {
    useRobotStore.setState({
      demoMode: false,
      connected: false,
      connectionStatus: 'offline',
    })
  }
}

export function isDemoRunning(): boolean {
  return runtime.timer !== null
}
