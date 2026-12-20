import { useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { endpointLabel, formatLatency, streamQuality, validateVideoUrl, validateWsUrl } from '@/lib/connection';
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
  const videoQuality = useRobotStore((state) => state.videoQuality);
  const setVideoQuality = useRobotStore((state) => state.setVideoQuality);
  const hotspotIp = useRobotStore((state) => state.hotspotIp);
  const setHotspotIp = useRobotStore((state) => state.setHotspotIp);
  const [hotspotDraft, setHotspotDraft] = useState(hotspotIp);
  const demoMode = useRobotStore((state) => state.demoMode);
  const startDemoMode = useRobotStore((state) => state.startDemoMode);
  const stopDemoMode = useRobotStore((state) => state.stopDemoMode);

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
                'flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-[transform,opacity] duration-150 active:scale-[0.99]',
                status.tone === 'live' ? 'border-[#0A84FF] bg-[#1C1C1E]' : 'border-white/[0.06] bg-[#1C1C1E]',
              )}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1E1E22]">
                <span className={cn('h-2 w-2 rounded-full', status.tone === 'live' ? 'bg-[#30D158]' : 'bg-[#3A3A3C]')} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{endpoint.name}</span>
                <span
                  className={cn(
                    'mt-0.5 block text-[13px]',
                    status.tone === 'live' && 'text-white',
                    status.tone === 'busy' && 'text-[#FB923C]',
                    status.tone === 'idle' && 'text-[#8E8E93]',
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
              placeholder="ws://192.168.1.50:9095"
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

      <div className="rounded-2xl border border-white/10 bg-[#1C1C1E] p-3">
        <label className="block text-xs text-muted-foreground" htmlFor="hotspot-ip">Local hotspot IP</label>
        <div className="mt-2 flex gap-2">
          <input
            id="hotspot-ip"
            value={hotspotDraft}
            onChange={(event) => setHotspotDraft(event.target.value)}
            placeholder="192.168.4.1"
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-background px-3 py-2.5 text-base outline-none"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
          <button
            type="button"
            onClick={() => {
              const result = setHotspotIp(hotspotDraft);
              if (!result.ok) toast.error(result.error);
              else toast.message('Using hotspot', { id: 'endpoint', description: result.url });
            }}
            className="rounded-xl bg-white/10 px-3 text-sm"
          >
            Use
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-[13px] text-zinc-400">
            Video {streamQuality(latencyMs, videoQuality) === 'lo' ? 'low bandwidth' : 'full'}
            {videoQuality == null && latencyMs != null && latencyMs >= 250 ? ' · auto' : ''}
          </p>
          <div className="flex rounded-full bg-black/40 p-0.5">
            {([
              ['auto', null],
              ['Full', 'full'],
              ['Low', 'lo'],
            ] as const).map(([label, value]) => (
              <button
                key={label}
                type="button"
                onClick={() => setVideoQuality(value)}
                className={cn('rounded-full px-2.5 py-1 text-[12px]', videoQuality === value ? 'bg-white text-black' : 'text-[#C7C7CC]')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          if (demoMode) stopDemoMode();
          else startDemoMode();
        }}
        className="h-11 rounded-full border border-white/[0.12] text-[14px] text-white"
      >
        {demoMode ? 'Stop demo' : 'Start demo'}
      </button>

      <button
        type="button"
        onClick={() => {
          rediscover();
          toast.message('Searching for the Pi', { id: 'rediscover' });
        }}
        className="h-12 rounded-full bg-[#0A84FF] text-[15px] font-semibold text-white transition-[transform,opacity] duration-150 active:scale-95"
      >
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
