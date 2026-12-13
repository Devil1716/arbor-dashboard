import { useEffect, useMemo, useState } from 'react';
import { Video } from 'lucide-react';
import { STREAM_STALL_MS, formatLatency, streamRetryDelay } from '@/lib/connection';
import { useRobotStore } from '@/store/useRobotStore';

function CameraStream({ url }: { url: string | null }) {
  const latencyMs = useRobotStore((state) => state.latencyMs);
  const phase = useRobotStore((state) => state.phase);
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

  const chip = !url ? 'Offline' : live ? 'Live' : attempt > 0 ? 'Retrying' : 'Connecting';
  const right = live && phase === 'connected' ? formatLatency(latencyMs) : chip;

  return (
    <section data-testid="camera-feed" className="panel relative overflow-hidden rounded-2xl">
      <div className="relative aspect-video w-full bg-[#090a0d] lg:aspect-auto lg:h-60">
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
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.45),transparent_42%)]" />
        {!live ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-zinc-400">
            <Video className="h-6 w-6" />
            <span className="text-sm">{url ? chip : 'No picture yet'}</span>
          </div>
        ) : null}
        <div className="pointer-events-none absolute left-2.5 top-2.5 rounded-full border border-white/10 bg-black/55 px-2.5 py-1 text-[10px] font-medium tracking-[0.12em] text-white">
          CAM 01 · {live ? 'LIVE' : chip.toUpperCase()}
        </div>
        <div className="num pointer-events-none absolute right-2.5 top-2.5 rounded-full border border-white/10 bg-black/55 px-2.5 py-1 text-[10px] font-medium tracking-wide text-white">
          {right}
        </div>
      </div>
    </section>
  );
}

export function CameraFeed() {
  const url = useRobotStore((state) => state.videoUrl);
  const nonce = useRobotStore((state) => state.streamNonce);
  return <CameraStream key={`${url ?? ''}:${nonce}`} url={url} />;
}
