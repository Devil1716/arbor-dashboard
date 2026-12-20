import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import { Bluetooth, Eye, EyeOff, Gamepad2, LocateFixed, Lock, Navigation, Pause, RefreshCw, Route, Settings as SettingsIcon, Unlock, X } from 'lucide-react';
import { toast } from 'sonner';
import { ArborRover3D } from '@/components/ArborRover3D';
import { DemoFeed } from '@/components/DemoFeed';
import { isDemoVideoUrl } from '@/lib/utils';
import { STREAM_STALL_MS, formatLatency, phaseLabel, streamRetryDelay } from '@/lib/connection';
import { preferredStage, type StageMode } from '@/lib/roverModel';
import { speedPreset } from '@/lib/drive';
import { sendUserCommand } from '@/lib/feedback';
import { cn } from '@/lib/utils';
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion';
import { useRobotStore, type RobotMode } from '@/store/useRobotStore';
import { ConnectionPanel } from '@/components/ConnectionPanel';
import { DPad } from '@/components/DPad';
import { EmergencyStop, EStopBanner } from '@/components/EmergencyStop';
import { Joystick } from '@/components/Joystick';
import { Press, SlidePill } from '@/components/motion-ui';
import { TelemetryStrip } from '@/components/TelemetryStrip';
import { Slider } from '@/components/ui/slider';

const ENTER = { type: 'spring' as const, stiffness: 320, damping: 30 };

const MODES: { mode: RobotMode; short: string; icon: typeof Gamepad2 }[] = [
  { mode: 'Manual', short: 'Manual', icon: Gamepad2 },
  { mode: 'Autonomous', short: 'Auto', icon: Route },
  { mode: 'GPS Follow', short: 'GPS', icon: Navigation },
  { mode: 'BLE Follow', short: 'BLE', icon: Bluetooth },
  { mode: 'Human Tracking', short: 'Track', icon: LocateFixed },
];

function tone(cm: number, has: boolean) {
  if (!has) return 'bg-[#3A3A3C]';
  if (cm < 50) return 'bg-[#FF453A]';
  if (cm <= 100) return 'bg-[#FF9F0A]';
  return 'bg-[#30D158]';
}

function StageToggle({ stage, onChange }: { stage: StageMode; onChange: (mode: StageMode) => void }) {
  const items: { id: StageMode; label: string; short: string }[] = [
    { id: 'model', label: '3D ARBOR', short: '3D' },
    { id: 'camera', label: 'Camera', short: 'Camera' },
  ];
  return (
    <div className="pod pointer-events-auto absolute left-1/2 top-[7.15rem] z-40 flex h-9 -translate-x-1/2 items-center rounded-full p-0.5 lg:top-[4.35rem]">
      {items.map((item) => {
        const active = stage === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-label={item.label}
            aria-pressed={active}
            onClick={() => onChange(item.id)}
            className={cn('relative h-8 rounded-full px-3 text-[12px] font-medium', active ? 'text-black' : 'text-[#C7C7CC]')}
          >
            {active ? <SlidePill id="stage-mode" className="rounded-full bg-white" /> : null}
            <span className="relative sm:hidden">{item.short}</span>
            <span className="relative hidden sm:inline">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function Stage() {
  const url = useRobotStore((state) => state.videoUrl);
  const nonce = useRobotStore((state) => state.streamNonce);
  const phase = useRobotStore((state) => state.phase);
  const roll = useRobotStore((state) => state.imu.roll);
  const pitch = useRobotStore((state) => state.imu.pitch);
  const bumpStream = useRobotStore((state) => state.bumpStream);
  const [attempt, setAttempt] = useState(0);
  const [live, setLive] = useState(false);
  const [override, setOverride] = useState<StageMode | null>(null);
  const stage = override ?? preferredStage(live, phase === 'offline');
  const horizon = `translate(-50%, calc(-50% + ${Math.max(-24, Math.min(24, pitch))}px)) rotate(${-roll}deg)`;

  useEffect(() => {
    if (!url || live) return;
    const delay = attempt === 0 ? STREAM_STALL_MS : streamRetryDelay(attempt - 1);
    const timer = window.setTimeout(() => setAttempt((value) => value + 1), delay);
    return () => window.clearTimeout(timer);
  }, [url, live, attempt]);

  return (
    <>
    <section data-testid="camera-feed" className={cn('absolute inset-0 overflow-hidden bg-[#0B1018]', stage !== 'camera' && 'pointer-events-none invisible')}>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#0B1018_0%,#121923_46%,#0E141C_100%)]" />
      <svg className="absolute inset-x-0 bottom-0 h-1/2 w-full opacity-40" viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden>
        <path d="M200 0 L0 200 M200 0 L80 200 M200 0 L160 200 M200 0 L240 200 M200 0 L320 200 M200 0 L400 200" stroke="rgba(255,255,255,0.16)" fill="none" />
        <path d="M0 70 H400 M0 120 H400 M0 165 H400" stroke="rgba(255,255,255,0.1)" fill="none" />
      </svg>
      {isDemoVideoUrl(url) ? (
        <div className="absolute inset-0">
          <DemoFeed />
        </div>
      ) : url ? (
        <img
          key={`${url}-${nonce}-${attempt}`}
          src={`${url}${url.includes('?') ? '&' : '?'}r=${nonce}-${attempt}`}
          alt="Robot camera"
          decoding="async"
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-200"
          style={{ opacity: live ? 1 : 0 }}
          onLoad={() => setLive(true)}
          onError={() => {
            setLive(false);
            setAttempt((value) => value + 1);
          }}
        />
      ) : null}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.45),transparent)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-[linear-gradient(to_top,rgba(0,0,0,0.5),transparent)]" />
      <div className="pointer-events-none absolute left-3 top-[7.25rem] z-10 flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[10px] tracking-[0.16em] text-white/80 lg:left-5 lg:top-[4.75rem]">
        <span className={cn('h-1.5 w-1.5 rounded-full', live ? 'bg-[#30D158]' : 'bg-white/40')} />
        {live ? 'LIVE' : 'STANDBY'}
      </div>
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 opacity-[0.18]">
        <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white" />
        <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-white" />
        <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
      </div>
      <div className="pointer-events-none absolute left-1/2 top-1/2 w-44" style={{ transform: horizon }}>
        <div className="h-px w-full bg-white/[0.18]" />
      </div>
      <span className="sr-only">{live ? 'LIVE' : 'STANDBY'}</span>
      {!live ? (
        <div className="absolute left-1/2 top-[36%] z-10 flex -translate-x-1/2 flex-col items-center gap-3">
          <div className="pod flex items-center gap-2 rounded-full px-4 py-2 text-sm text-[#C7C7CC]">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-white" />
            {phase === 'offline' ? 'Camera offline' : 'Camera unavailable'}
          </div>
          <Press type="button" onClick={() => bumpStream()} className="rounded-full bg-[#0A84FF] px-4 py-1.5 text-sm font-semibold text-white">
            Retry
          </Press>
        </div>
      ) : null}
    </section>
    <div className={cn('absolute inset-0 bg-[linear-gradient(180deg,#0B1018_0%,#121923_42%,#0E141C_100%)]', stage !== 'model' && 'pointer-events-none invisible')} data-testid="rover-stage" data-stage={stage}>
      <ArborRover3D active={stage === 'model'} />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.45),transparent)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-[linear-gradient(to_top,rgba(0,0,0,0.55),transparent)]" />
    </div>
    <StageToggle stage={stage} onChange={setOverride} />
    </>
  );
}

function StatusCapsule({ onOpen }: { onOpen: () => void }) {
  const phase = useRobotStore((state) => state.phase);
  const latencyMs = useRobotStore((state) => state.latencyMs);
  const live = phase === 'connected';
  const label = live ? 'Online' : phase === 'offline' ? 'Offline' : phaseLabel(phase);

  return (
    <button
      type="button"
      data-testid="connection-status"
      data-phase={phase}
      onClick={onOpen}
      className="pod flex h-11 items-center gap-2 rounded-full px-3.5"
    >
      <span className="text-[15px] font-semibold tracking-tight">ARBOR</span>
      <span className={cn('h-1.5 w-1.5 rounded-full', live ? 'bg-[#30D158]' : 'bg-[#8E8E93]')} />
      <span className="text-[13px] text-white">{label}</span>
      {live ? <span className="num text-[12px] text-[#8E8E93]">{formatLatency(latencyMs)}</span> : null}
    </button>
  );
}

function ModeSwitcher() {
  const mode = useRobotStore((state) => state.mode);
  const setMode = useRobotStore((state) => state.setMode);
  return (
    <div className="pod hide-scrollbar flex h-11 w-full items-center justify-between gap-0.5 overflow-x-auto rounded-full px-1 lg:w-auto lg:justify-start">
      {MODES.map((item) => {
        const active = mode === item.mode;
        const Icon = item.icon;
        return (
          <button
            key={item.mode}
            type="button"
            onClick={() => {
              void setMode(item.mode).then((result) => {
                if (!result.ok) toast.error('Mode not changed', { id: 'mode', description: 'The robot link is down.' });
              });
            }}
            className={cn('relative flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium', active ? 'text-black' : 'text-[#C7C7CC]')}
          >
            {active ? <SlidePill id="cockpit-mode" className="rounded-full bg-white" /> : null}
            <Icon className="relative h-3.5 w-3.5" />
            <span className="relative hidden sm:inline">{item.short}</span>
          </button>
        );
      })}
    </div>
  );
}

function DrivePod() {
  const mode = useRobotStore((state) => state.mode);
  const [scheme, setScheme] = useState<'analog' | 'fine' | 'dpad'>('analog');
  return (
    <m.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={ENTER}
      className="pod absolute bottom-[4.75rem] left-3 z-20 w-[150px] rounded-[28px] p-2 lg:bottom-5 lg:left-5 lg:w-[248px]"
    >
      {mode === 'Manual' ? (
        <>
          <div className="mx-auto mb-1 grid w-fit grid-cols-3 rounded-full bg-black/40 p-0.5">
            {(['analog', 'fine', 'dpad'] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setScheme(id)}
                className={cn('relative whitespace-nowrap rounded-full px-1.5 py-1 text-[10px] capitalize', scheme === id ? 'text-white' : 'text-[#8E8E93]')}
              >
                {scheme === id ? <SlidePill id="drive-mode-pill" className="rounded-full bg-[#2C2C2E]" /> : null}
                <span className="relative">{id === 'dpad' ? 'D-Pad' : id}</span>
              </button>
            ))}
          </div>
          <div className="h-[178px] overflow-hidden lg:h-auto lg:overflow-visible">
            <div className="origin-top scale-[0.64] lg:scale-100">
              {scheme === 'dpad' ? <DPad /> : <Joystick gain={scheme === 'fine' ? 0.35 : 1} />}
            </div>
          </div>
        </>
      ) : (
        <p className="px-3 py-8 text-center text-sm text-[#8E8E93]">Manual drive is locked while {mode} is active.</p>
      )}
    </m.section>
  );
}

function SpeedCluster() {
  const maxSpeed = useRobotStore((state) => state.maxSpeed);
  const setMaxSpeed = useRobotStore((state) => state.setMaxSpeed);
  const preset = speedPreset(maxSpeed);
  const presets = [
    { id: 'Crawl', value: 35 },
    { id: 'Cruise', value: 70 },
    { id: 'Sport', value: 100 },
  ] as const;
  return (
    <div className="flex w-full flex-col gap-1.5 lg:w-[156px]">
      <div className="flex items-center gap-2">
        <span className="num text-lg font-semibold">{maxSpeed}%</span>
        <Slider
          className="min-w-0 flex-1"
          min={10}
          max={100}
          step={1}
          value={[maxSpeed]}
          onValueChange={(value) => {
            if (value[0] != null) setMaxSpeed(value[0]);
          }}
          aria-label="Speed limit"
        />
      </div>
      <div className="grid grid-cols-3 rounded-full bg-black/35 p-0.5">
        {presets.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setMaxSpeed(item.value)}
            className={cn('relative rounded-full px-1 py-1 text-[10px]', preset === item.id ? 'text-white' : 'text-[#8E8E93]')}
          >
            {preset === item.id ? <SlidePill id="speed-preset-pill" className="rounded-full bg-[#2C2C2E]" /> : null}
            <span className="relative">{item.id}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ActionButtons() {
  const enabled = useRobotStore((state) => (state.demoMode || state.phase === 'connected') && !state.emergencyStop);
  const bumpStream = useRobotStore((state) => state.bumpStream);
  const [armed, setArmed] = useState(false);
  const items = [
    { id: 'lock', label: 'Lock', icon: Lock, hot: armed, onClick: () => { if (sendUserCommand({ command: 'LOCK_FACE' }, 'Face lock sent').ok) setArmed(true); } },
    { id: 'unlock', label: 'Unlock', icon: Unlock, hot: false, onClick: () => { if (sendUserCommand({ command: 'UNLOCK_TARGET' }, 'Target unlocked').ok) setArmed(false); } },
    { id: 'zero', label: 'Zero', icon: Pause, hot: false, disabled: !enabled, onClick: () => sendUserCommand({ left: 0, right: 0 }, 'Motors zeroed') },
    { id: 'refresh', label: 'Refresh', icon: RefreshCw, hot: false, onClick: () => { bumpStream(); toast.success('Camera refreshing', { id: 'camera-refresh' }); } },
  ];
  return (
    <div className="flex items-end justify-between gap-1 lg:justify-start lg:gap-2">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div key={item.id} className="flex flex-col items-center gap-1">
            <Press
              type="button"
              disabled={item.disabled}
              aria-pressed={item.hot}
              onClick={item.onClick}
              className={cn('flex h-9 w-9 items-center justify-center rounded-full border border-white/10 disabled:opacity-40 lg:h-11 lg:w-11', item.hot ? 'bg-white text-black' : 'bg-[#2C313A] text-white')}
            >
              <Icon className="h-4 w-4" />
            </Press>
            <span className="text-[10px] text-[#8E8E93]">{item.label}</span>
          </div>
        );
      })}
    </div>
  );
}

function CenterDock() {
  return (
    <div className="pointer-events-none absolute bottom-5 left-1/2 z-20 hidden -translate-x-1/2 lg:block">
      <m.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={ENTER}
        className="pod pointer-events-auto flex items-center gap-3 rounded-[28px] px-3 py-2.5"
      >
        <ActionButtons />
        <span className="h-6 w-px bg-white/[0.12]" />
        <SpeedCluster />
        <span className="h-6 w-px bg-white/[0.12]" />
        <EmergencyStop />
      </m.div>
    </div>
  );
}

function MobileDock() {
  return (
    <m.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={ENTER}
      className="pod absolute bottom-[4.75rem] right-3 z-20 flex w-[168px] flex-col gap-2 rounded-[24px] p-2 lg:hidden"
    >
      <SpeedCluster />
      <ActionButtons />
    </m.div>
  );
}

function ProximityMini() {
  const front = useRobotStore((state) => state.ultrasonics.front);
  const rear = useRobotStore((state) => state.ultrasonics.rear);
  const left = useRobotStore((state) => state.ultrasonics.left);
  const right = useRobotStore((state) => state.ultrasonics.right);
  const roll = useRobotStore((state) => state.imu.roll);
  const pitch = useRobotStore((state) => state.imu.pitch);
  const yaw = useRobotStore((state) => state.imu.yaw);
  const has = useRobotStore((state) => state.lastTelemetryAt != null);
  const cell = (label: string, cm: number) => (
    <div className="text-center">
      <div className="text-[9px] tracking-[0.12em] text-[#8E8E93]">{label}</div>
      <div className="num text-[12px]">{has ? Math.round(cm) : '—'}</div>
      <div className="mx-auto mt-0.5 h-1 w-8 overflow-hidden rounded-full bg-white/10">
        <div className={cn('h-full w-full origin-left', tone(cm, has))} style={{ transform: `scaleX(${has ? Math.max(0.18, Math.min(1, cm / 160)) : 0.18})` }} />
      </div>
    </div>
  );
  return (
    <div>
      <div className="grid grid-cols-3 items-center gap-1">
        <div />
        {cell('FRONT', front)}
        <div />
        {cell('LEFT', left)}
        <svg viewBox="0 0 64 80" className="mx-auto h-14 w-12" aria-hidden>
          <rect x="18" y="10" width="28" height="58" rx="10" fill="none" stroke="#fff" />
          <rect x="8" y="22" width="8" height="14" rx="2" fill="none" stroke="#fff" />
          <rect x="48" y="22" width="8" height="14" rx="2" fill="none" stroke="#fff" />
          <rect x="26" y="20" width="12" height="4" fill="#fff" />
        </svg>
        {cell('RIGHT', right)}
        <div />
        {cell('REAR', rear)}
        <div />
      </div>
      <p className="num mt-1 text-center text-[10px] text-[#8E8E93]">
        R {has ? roll.toFixed(1) : '—'}° · P {has ? pitch.toFixed(1) : '—'}° · Y {has ? yaw.toFixed(1) : '—'}°
      </p>
    </div>
  );
}

function MapMini() {
  const lat = useRobotStore((state) => state.robotLocation?.lat ?? null);
  const lng = useRobotStore((state) => state.robotLocation?.lng ?? null);
  const yaw = useRobotStore((state) => state.imu.yaw);
  const has = lat != null && lng != null;
  return (
    <div>
      <div className="relative h-28 overflow-hidden rounded-xl bg-[#111113]">
        <svg viewBox="0 0 160 110" className="h-full w-full" aria-hidden>
          {[24, 40, 56].map((radius) => (
            <circle key={radius} cx="80" cy="55" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" />
          ))}
          <line x1="80" y1="8" x2="80" y2="102" stroke="rgba(255,255,255,0.08)" />
          <line x1="12" y1="55" x2="148" y2="55" stroke="rgba(255,255,255,0.08)" />
        </svg>
        <div className="absolute left-1/2 top-1/2" style={{ transform: `translate(-50%, -50%) rotate(${has ? yaw : 0}deg)` }}>
          <span className="absolute left-1/2 top-0 h-3 w-1.5 -translate-x-1/2 rounded-sm bg-[#0A84FF]/80" />
          <span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#0A84FF]" />
        </div>
      </div>
      <p className="num mt-1 text-center text-[10px] text-[#C7C7CC]">{has ? `${lat.toFixed(5)}, ${lng.toFixed(5)}` : 'No GPS fix'}</p>
    </div>
  );
}

function Pip() {
  const [tab, setTab] = useState<'proximity' | 'map'>('proximity');
  const [open, setOpen] = useState(false);
  return (
    <m.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={ENTER}
      className={cn(
        'pod absolute right-3 top-[10.25rem] z-20 lg:bottom-5 lg:right-5 lg:top-auto lg:w-[250px] lg:rounded-[22px] lg:p-2',
        open ? 'w-[210px] rounded-[22px] p-2' : 'rounded-full px-3 py-2',
      )}
    >
      <button type="button" className={cn('flex w-full items-center justify-between gap-3 lg:hidden', open && 'mb-2')} onClick={() => setOpen((value) => !value)}>
        <span className="text-[12px] font-medium">{tab === 'proximity' ? 'Proximity' : 'Map'}</span>
        <span className="text-[11px] text-[#8E8E93]">{open ? 'Hide' : 'Show'}</span>
      </button>
      <div className={cn(!open && 'hidden lg:block')}>
        <div className="mb-2 grid grid-cols-2 rounded-full bg-black/35 p-0.5">
          {(['proximity', 'map'] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={cn('relative rounded-full py-1 text-[11px] capitalize', tab === id ? 'text-white' : 'text-[#8E8E93]')}
            >
              {tab === id ? <SlidePill id="pip-tab" className="rounded-full bg-[#2C2C2E]" /> : null}
              <span className="relative">{id}</span>
            </button>
          ))}
        </div>
        {tab === 'proximity' ? <ProximityMini /> : <MapMini />}
      </div>
    </m.section>
  );
}

function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const reduce = usePrefersReducedMotion();
  return (
    <m.aside
      role="dialog"
      aria-label={title}
      initial={reduce ? false : { opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
      transition={reduce ? { duration: 0 } : ENTER}
      className="pod sheet fixed z-50 flex max-h-[82dvh] flex-col overflow-hidden rounded-[24px] p-4 max-lg:inset-x-3 max-lg:bottom-3 lg:bottom-4 lg:right-4 lg:top-4 lg:w-[400px]"
    >
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </m.aside>
  );
}

export function Cockpit({ initialSheet = null }: { initialSheet?: 'settings' | 'telemetry' | null }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [sheet, setSheet] = useState<'settings' | 'telemetry' | null>(initialSheet);
  const [clean, setClean] = useState(false);
  const battery = useRobotStore((state) => state.battery);
  const hasTelemetry = useRobotStore((state) => state.lastTelemetryAt != null);
  const cpu = useRobotStore((state) => state.cpuUsage);
  const temperature = useRobotStore((state) => state.temperature);

  const closeSheet = () => {
    setSheet(null);
    if (location.pathname === '/settings') navigate('/');
  };

  return (
    <div data-testid="dashboard" className="relative h-dvh w-screen overflow-hidden">
      <Stage />
      <div className="absolute left-3 right-3 top-3 z-30 flex flex-col gap-2 lg:left-5 lg:right-5 lg:top-4">
        <div className="flex items-center justify-between gap-2">
          <StatusCapsule onOpen={() => setSheet('settings')} />
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Telemetry" onClick={() => setSheet('telemetry')} className="pod flex h-11 items-center gap-2 rounded-full px-3 text-[12px]">
              <span className="num hidden lg:inline">CPU {hasTelemetry ? `${Math.round(cpu)}%` : '—'}</span>
              <span className="hidden text-white/30 lg:inline">·</span>
              <span className="num hidden lg:inline">{hasTelemetry ? `${Math.round(temperature)}°` : '—'}</span>
              <span className="hidden text-white/30 lg:inline">·</span>
              <span className="num font-semibold">{hasTelemetry ? `${Math.round(battery)}%` : '—'}</span>
            </button>
            <button type="button" aria-label="Settings" onClick={() => setSheet('settings')} className="pod flex h-11 w-11 items-center justify-center rounded-full">
              <SettingsIcon className="h-4 w-4" />
            </button>
            <button type="button" aria-label="Clean view" aria-pressed={clean} onClick={() => setClean((value) => !value)} className="pod flex h-11 w-11 items-center justify-center rounded-full">
              {clean ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <div className="lg:absolute lg:left-1/2 lg:top-0 lg:-translate-x-1/2">
          <ModeSwitcher />
        </div>
      </div>

      {!clean ? (
        <>
          <DrivePod />
          <CenterDock />
          <MobileDock />
          <Pip />
        </>
      ) : null}
      {clean ? (
        <div className="absolute bottom-5 left-1/2 z-[60] -translate-x-1/2">
          <EmergencyStop />
        </div>
      ) : (
        <div className="absolute bottom-3 left-1/2 z-[60] -translate-x-1/2 lg:hidden">
          <EmergencyStop hotkey={false} />
        </div>
      )}
      <div className="absolute inset-x-0 bottom-[4.75rem] z-30 lg:bottom-[5.5rem]">
        <EStopBanner />
      </div>

      <AnimatePresence>
        {sheet ? (
          <Sheet key={sheet} title={sheet === 'settings' ? 'Pi link' : 'Telemetry'} onClose={closeSheet}>
            <div data-testid={sheet === 'settings' ? 'settings' : 'telemetry-sheet'}>
              {sheet === 'settings' ? <ConnectionPanel showRobot /> : <TelemetryStrip />}
            </div>
          </Sheet>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
