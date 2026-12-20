import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { endpointLabel, type ConnectionPhase } from '@/lib/connection';
import { wsService } from '@/lib/ws';
import { useRobotStore } from '@/store/useRobotStore';

export function LinkAnnouncer() {
  const phase = useRobotStore((state) => state.phase);
  const url = useRobotStore((state) => state.wsUrl);
  const previous = useRef<ConnectionPhase | null>(null);

  useEffect(() => {
    const from = previous.current;
    previous.current = phase;
    if (from == null || from === phase) return;
    if (phase === 'connected') {
      toast.success('Robot link established', {
        id: 'link-phase',
        description: url ? endpointLabel(url) : undefined,
      });
    } else if (from === 'connected' && phase === 'reconnecting') {
      toast.warning('Link lost', {
        id: 'link-phase',
        description: 'Reconnecting with backoff.',
      });
    } else if (phase === 'offline') {
      toast.error('Offline', {
        id: 'link-phase',
        description: 'Drive controls stay locked until the network returns.',
      });
    }
  }, [phase, url]);

  useEffect(() => {
    const unsubscribe = wsService.onCommand((result) => {
      if (result.reason === 'timeout') {
        toast.error('Command timed out', {
          id: `cmd-${result.command}`,
          description: 'Nothing came back from the robot.',
        });
      } else if (result.reason === 'lost') {
        toast.error('Command not confirmed', {
          id: `cmd-${result.command}`,
          description: 'The link dropped before the robot answered.',
        });
      }
    });
    return () => {
      unsubscribe();
    };
  }, []);

  return null;
}
