import { toast } from 'sonner';
import { wsService } from '@/lib/ws';

export function sendUserCommand(payload: unknown, success: string) {
  const result = wsService.send(payload);
  if (result.ok) toast.success(success, { id: success });
  else if (result.queued) {
    toast.warning('Emergency stop queued', {
      id: 'estop',
      description: 'It will be sent as soon as the link returns.',
    });
  } else {
    toast.error('Command not sent', {
      id: 'cmd-offline',
      description: 'The robot link is down.',
    });
  }
  return result;
}
