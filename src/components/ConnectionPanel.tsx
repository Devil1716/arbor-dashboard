import { useState } from 'react';
import { Plus, Radio } from 'lucide-react';
import { toast } from 'sonner';
import { endpointLabel, formatLatency, validateVideoUrl, validateWsUrl } from '@/lib/connection';
import { catalog, endpointTone } from '@/lib/endpoints';
import { cn } from '@/lib/utils';
import { useRobotStore } from '@/store/useRobotStore';

export function ConnectionPanel({ showRobot = false }: { showRobot?: boolean }) {
  const phase = useRobotStore((state) => state.phase);
  const activeUrl = useRobotStore((state) => (state.phase === 'connected' ? state.wsUrl : null));
  const targetUrl = useRobotStore((state) => state.targetUrl);
  const lastKnown = useRobotStore((state) => state.lastKnownUrl);
  const preferred = useRobotStore((state) => state.preferredUrl);
  const latencyMs = useRobotStore((state) => state.latencyMs);
  const custom = useRobotStore((state) => state.customEndpoints);
  const linkError = useRobotStore((state) => state.linkError);
  const attempt = useRobotStore((state) => state.reconnectAttempt);
  const preferEndpoint = useRobotStore((state) => state.preferEndpoint);
  const addEndpoint = useRobotStore((state) => state.addEndpoint);
  const rediscover = useRobotStore((state) => state.rediscover);
  const followDistance = useRobotStore((state) => state.followDistance);
  const setFollowDistance = useRobotStore((state) => state.setFollowDistance);

  const [adding, setAdding] = useState(false);
  const [ws, setWs] = useState('');
  const [video, setVideo] = useState('');
  const [error, setError] = useState<string | null>(null);

  const endpoints = catalog(custom, lastKnown, preferred);

  const saveEndpoint = () => {
    const wsCheck = validateWsUrl(ws);
    const videoCheck = validateVideoUrl(video);
    if (!wsCheck.ok) {
      setError(wsCheck.error);
      return;
    }
    if (!videoCheck.ok) {
      setError(videoCheck.error);
      return;
    }
    const result = addEndpoint(wsCheck.url, video);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setAdding(false);
    setWs('');
    setVideo('');
    toast.success('Endpoint added', { id: 'endpoint', description: endpointLabel(wsCheck.url) });
  };

  return (
    <div data-testid="endpoint-list" className="flex flex-col gap-3">
      <div>
        <h2 className="micro">Robot endpoints</h2>
        <p className="mt-1 text-[13px] text-zinc-400">
          {phase === 'reconnecting' && attempt > 0 ? `Retry ${attempt}. ` : null}
          Last good host is tried first. Discovery reuses the socket that answers.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        {endpoints.map((endpoint) => {
          const status = endpointTone(endpoint.url, phase, activeUrl, targetUrl, preferred);
          const badge = status.tone === 'live' ? formatLatency(latencyMs) : '—';
          return (
            <button
              key={endpoint.url}
              type="button"
              onClick={() => {
                const result = preferEndpoint(endpoint.url);
                if (!result.ok) toast.error(result.error);
                else toast.message('Switching link', { id: 'endpoint', description: endpoint.name });
              }}
              className={cn(
                'flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-[transform,opacity] duration-150 active:scale-[0.99]',
                status.tone === 'live' ? 'live-surface' : 'panel',
              )}
            >
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/30">
                {status.tone === 'live' ? <span className="beacon absolute h-8 w-8 rounded-full border border-[#10b981]/50" /> : null}
                <Radio className={cn('relative h-5 w-5', status.tone === 'live' ? 'text-[#10b981]' : 'text-zinc-500')} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{endpoint.name}</span>
                <span
                  className={cn(
                    'mt-0.5 block text-[13px]',
                    status.tone === 'live' && 'text-live',
                    status.tone === 'busy' && 'text-warning',
                    status.tone === 'idle' && 'text-muted-foreground',
                  )}
                >
                  {status.label}
                  <span className="text-muted-foreground"> · {endpoint.detail}</span>
                </span>
              </span>
              <span className="num rounded-xl bg-background px-2.5 py-1.5 text-[13px]">{badge}</span>
            </button>
          );
        })}

        {adding ? (
          <div className="rounded-2xl border border-white/10 bg-card p-3">
            <label className="block text-xs text-muted-foreground" htmlFor="ws-url">WebSocket</label>
            <input
              id="ws-url"
              value={ws}
              onChange={(event) => setWs(event.target.value)}
              placeholder="ws://192.168.1.50:9090"
              className="mt-1 w-full rounded-xl border border-white/10 bg-background px-3 py-2.5 text-base outline-none"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
            <label className="mt-3 block text-xs text-muted-foreground" htmlFor="video-url">Video, optional</label>
            <input
              id="video-url"
              value={video}
              onChange={(event) => setVideo(event.target.value)}
              placeholder="http://192.168.1.50:8080/video"
              className="mt-1 w-full rounded-xl border border-white/10 bg-background px-3 py-2.5 text-base outline-none"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
            {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => setAdding(false)} className="flex-1 rounded-xl border border-white/10 py-2.5 text-sm">
                Cancel
              </button>
              <button type="button" onClick={saveEndpoint} className="flex-1 rounded-xl bg-[#F3F1EC] py-2.5 text-sm font-medium text-[#14120E]">
                Save
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setAdding(true);
              setError(null);
            }}
            className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-white/15 px-3 py-3 text-left text-[15px]"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-card">
              <Plus className="h-5 w-5" />
            </span>
            Add endpoint
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          rediscover();
          toast.message('Searching for the Pi', { id: 'rediscover' });
        }}
        className="relative h-11 overflow-hidden rounded-full bg-[#f4f1ea] text-[15px] font-semibold text-[#14120e] transition-[transform,opacity] duration-150 active:scale-[0.99]"
      >
        {(phase === 'discovering' || phase === 'connecting') ? (
          <span className="radar-sweep pointer-events-none absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border-2 border-transparent border-t-[#10b981]" />
        ) : null}
        Reconnect / Rediscover Pi
      </button>
      {linkError ? <p className="text-center text-[13px] text-warning">{linkError}</p> : null}

      {showRobot ? <div className="panel rounded-2xl px-4 py-4">
        <p className="micro mb-3">Follow behavior</p>
        <div className="flex items-center justify-between">
          <h3 className="text-sm text-zinc-300">Follow distance</h3>
          <span className="num text-sm">{followDistance.toFixed(1)} m</span>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <button
            type="button"
            aria-label="Decrease follow distance"
            onClick={() => {
              const result = setFollowDistance(followDistance - 0.5);
              if (!result.ok) toast.message('Saved on this phone', { id: 'follow', description: 'It will send when the link is up.' });
            }}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 text-lg"
          >
            −
          </button>
          <button
            type="button"
            aria-label="Increase follow distance"
            onClick={() => {
              const result = setFollowDistance(followDistance + 0.5);
              if (!result.ok) toast.message('Saved on this phone', { id: 'follow', description: 'It will send when the link is up.' });
            }}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 text-lg"
          >
            +
          </button>
        </div>
      </div> : null}
    </div>
  );
}
