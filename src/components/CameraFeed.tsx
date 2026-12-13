import { useEffect, useMemo, useState } from 'react';
import { STREAM_STALL_MS, streamRetryDelay } from '@/lib/connection';
import { useRobotStore } from '@/store/useRobotStore';
import { Press } from '@/components/motion-ui';

function CameraStream({ url }: { url: string | null }) {
  const phase = useRobotStore((state) => state.phase);
  const speed = useRobotStore((state) => state.maxSpeed);
  const mode = useRobotStore((state) => state.mode);
  const bumpStream = useRobotStore((state) => state.bumpStream);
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

  const offline = !url || phase === 'offline';

  return (
    <section data-testid="camera-feed" className="relative overflow-hidden rounded-[20px] border border-white/[0.06] bg-[#0A0A0C]">
      <div className="relative aspect-video w-full lg:aspect-auto lg:h-60">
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
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <div className="flex items-center gap-2 text-sm text-[#8E8E93]">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-white" />
              Camera unavailable
            </div>
            <Press
              type="button"
              onClick={() => bumpStream()}
              className="rounded-full bg-[#0A84FF] px-4 py-1.5 text-sm font-semibold text-white"
            >
              Retry
            </Press>
          </div>
        ) : null}
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium tracking-[0.08em] text-white">
          <span className={`h-1.5 w-1.5 rounded-full ${live && !offline ? 'bg-[#30D158]' : 'bg-[#8E8E93]'}`} />
          CAM 01 · {live ? 'LIVE' : 'STANDBY'}
        </div>
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 opacity-[0.15]">
          <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-white" />
          <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-white" />
          <span className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white" />
        </div>
        <div className="num pointer-events-none absolute bottom-3 left-3 rounded-full bg-black/70 px-2.5 py-1 text-[11px] tracking-wide text-white">
          {speed}% · {mode.toUpperCase()}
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
