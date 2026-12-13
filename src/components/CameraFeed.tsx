import { useEffect, useMemo, useState } from 'react';
import { STREAM_STALL_MS, formatLatency, streamRetryDelay } from '@/lib/connection';
import { useRobotStore } from '@/store/useRobotStore';

function Brackets() {
  const corner = 'absolute h-4 w-4 border-[#10b981]';
  return (
    <>
      <span className={`${corner} left-3 top-3 border-l border-t`} />
      <span className={`${corner} right-3 top-3 border-r border-t`} />
      <span className={`${corner} bottom-3 left-3 border-b border-l`} />
      <span className={`${corner} bottom-3 right-3 border-b border-r`} />
    </>
  );
}

function SignalBars({ level }: { level: number }) {
  return (
    <span className="flex items-end gap-0.5" aria-hidden>
      {[1, 2, 3, 4].map((bar) => (
        <span
          key={bar}
          className={bar <= level ? 'w-0.5 bg-[#22d3ee]' : 'w-0.5 bg-white/20'}
          style={{ height: `${4 + bar * 2}px` }}
        />
      ))}
    </span>
  );
}

function CameraStream({ url }: { url: string | null }) {
  const latencyMs = useRobotStore((state) => state.latencyMs);
  const phase = useRobotStore((state) => state.phase);
  const roll = useRobotStore((state) => state.imu.roll);
  const pitch = useRobotStore((state) => state.imu.pitch);
  const speed = useRobotStore((state) => state.maxSpeed);
  const mode = useRobotStore((state) => state.mode);
  const wifi = useRobotStore((state) => state.wifiStrength);
  const hasTelemetry = useRobotStore((state) => state.lastTelemetryAt != null);
  const [attempt, setAttempt] = useState(0);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!url || live) return;
    const delay = attempt === 0 ? STREAM_STALL_MS : streamRetryDelay(attempt - 1);
    const timer = setTimeout(() => setAttempt((value) => value + 1), delay);
    return () => clearTimeout(timer);
  }, [url, live, attempt]);

  const src = useMemo(() => {
    if (!url) return '';
    const join = url.includes('?') ? '&' : '?';
    return `${url}${join}r=${attempt}`;
  }, [url, attempt]);

  const searching = phase === 'discovering' || phase === 'connecting' || phase === 'reconnecting';
  const status = !url || phase === 'offline' ? 'LINK OFFLINE' : searching ? 'SEARCHING FOR ARBOR LINK...' : live ? 'LIVE' : 'LINKING';
  const bars = wifi === 'Strong' ? 4 : wifi === 'Medium' ? 3 : wifi === 'Weak' ? 2 : live ? 3 : 1;
  const horizon = hasTelemetry
    ? `translate(-50%, calc(-50% + ${Math.max(-28, Math.min(28, pitch * 1.4))}px)) rotate(${-roll}deg)`
    : 'translate(-50%, -50%)';

  return (
    <section data-testid="camera-feed" className="panel relative overflow-hidden rounded-2xl">
      <div className="relative aspect-video w-full bg-[#07090d] lg:aspect-auto lg:h-60">
        {url ? (
          <img
            src={src}
            alt="Robot camera"
            decoding="async"
            draggable={false}
            className="h-full w-full object-cover transition-opacity duration-150"
            style={{ opacity: live ? 1 : 0 }}
            onLoad={() => setLive(true)}
            onError={() => {
              setLive(false);
              setAttempt((value) => value + 1);
            }}
          />
        ) : null}
        {!live ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="radar-sweep h-40 w-40 rounded-full border border-[#10b981]/20 bg-[conic-gradient(from_0deg,transparent_0deg,transparent_280deg,rgba(16,185,129,0.35)_360deg)]" />
            <div className="absolute h-24 w-24 rounded-full border border-[#22d3ee]/20" />
            <div className="absolute h-12 w-12 rounded-full border border-white/15" />
          </div>
        ) : null}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.5),transparent_46%)]" />
        <Brackets />
        <div
          className="pointer-events-none absolute left-1/2 top-1/2 w-1/2"
          style={{ transform: horizon }}
        >
          <div className="h-px w-full bg-[#22d3ee]/80" />
          <div className="mx-auto mt-1 h-1.5 w-1.5 rounded-full border border-white/80" />
        </div>
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2">
          <span className="absolute left-1/2 top-0 h-1.5 w-px -translate-x-1/2 bg-white/80" />
          <span className="absolute bottom-0 left-1/2 h-1.5 w-px -translate-x-1/2 bg-white/80" />
          <span className="absolute left-0 top-1/2 h-px w-1.5 -translate-y-1/2 bg-white/80" />
          <span className="absolute right-0 top-1/2 h-px w-1.5 -translate-y-1/2 bg-white/80" />
        </div>
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/65 px-2.5 py-1 text-[10px] font-medium tracking-[0.14em] text-white">
          <span className={`h-1.5 w-1.5 rounded-full ${live ? 'beacon bg-[#10b981]' : 'bg-zinc-500'}`} />
          ARBOR-01 · {live ? 'LIVE' : phase === 'offline' || !url ? 'OFFLINE' : 'SEARCH'}
        </div>
        <div className="num pointer-events-none absolute right-3 top-3 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/65 px-2.5 py-1 text-[10px] text-white">
          <SignalBars level={bars} />
          RTT {live && phase === 'connected' ? formatLatency(latencyMs) : '—'}
        </div>
        <div className="num pointer-events-none absolute bottom-3 left-3 rounded-full border border-white/10 bg-black/65 px-2.5 py-1 text-[10px] tracking-wide text-white">
          {speed}% · {mode.toUpperCase()}
        </div>
        {!live ? (
          <div className="pointer-events-none absolute bottom-3 right-3 rounded-full border border-white/10 bg-black/65 px-2.5 py-1 text-[10px] tracking-[0.14em] text-[#22d3ee]">
            {status}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export function CameraFeed() {
  const url = useRobotStore((state) => state.videoUrl);
  const nonce = useRobotStore((state) => state.streamNonce);
  return <CameraStream key={`${url ?? ''}:${nonce}`} url={url} />;
}
