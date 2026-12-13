import { useEffect, useMemo, useState } from 'react';
import { Video } from 'lucide-react';
import { STREAM_STALL_MS, streamRetryDelay } from '@/lib/connection';
import { useRobotStore } from '@/store/useRobotStore';

function CameraStream({ url }: { url: string | null }) {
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

  return (
    <section data-testid="camera-feed" className="overflow-hidden rounded-2xl border border-white/10 bg-card">
      <div className="flex items-center justify-between px-4 py-3">
        <h2 className="text-sm font-medium">Camera</h2>
        <span className={live ? 'text-xs text-live' : 'text-xs text-muted-foreground'}>{chip}</span>
      </div>
      <div className="relative aspect-video bg-[#0A0B0C] lg:aspect-auto lg:h-64">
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
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <Video className="h-6 w-6" />
            <span className="text-sm">{url ? chip : 'No picture yet'}</span>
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
