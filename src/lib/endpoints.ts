import { endpointLabel } from '@/lib/connection';

export interface RobotEndpoint {
  id: string;
  name: string;
  url: string;
  detail: string;
}

export const BUILTIN_ENDPOINTS: readonly RobotEndpoint[] = [
  { id: 'tailscale', name: 'Tailscale (anywhere)', url: 'ws://babyyoda.tail8d4ec0.ts.net:9095', detail: 'babyyoda.tail8d4ec0.ts.net' },
  { id: 'arbor', name: 'arbor.local', url: 'ws://arbor.local:9095', detail: 'mDNS' },
  { id: 'raspberry', name: 'raspberrypi.local', url: 'ws://raspberrypi.local:9095', detail: 'mDNS' },
  { id: 'hotspot', name: 'Local hotspot', url: 'ws://192.168.4.1:9095', detail: 'Type the hotspot IP' },
];

export function catalog(
  custom: readonly RobotEndpoint[],
  lastKnown: string | null,
  preferred: string | null,
): RobotEndpoint[] {
  const list: RobotEndpoint[] = [...BUILTIN_ENDPOINTS];
  const extras = [lastKnown, preferred];
  for (const url of extras) {
    if (!url || list.some((item) => item.url === url)) continue;
    list.unshift({ id: url, name: endpointLabel(url), url, detail: 'Saved link' });
  }
  for (const item of custom) {
    if (list.some((existing) => existing.url === item.url)) continue;
    list.push(item);
  }
  return list;
}

export function endpointTone(
  url: string,
  phase: string,
  activeUrl: string | null,
  targetUrl: string | null,
  preferred: string | null,
): { label: string; tone: 'live' | 'busy' | 'idle' } {
  if (phase === 'connected' && activeUrl === url) return { label: 'Connected', tone: 'live' };
  if ((phase === 'connecting' || phase === 'reconnecting') && targetUrl === url) {
    return { label: 'Connecting', tone: 'busy' };
  }
  if (phase === 'discovering' && (targetUrl === url || (targetUrl == null && preferred === url))) {
    return { label: 'Searching', tone: 'busy' };
  }
  return { label: 'Available', tone: 'idle' };
}
