import { DRIVE_REPEAT_MS } from '@/lib/connection';
import type { WheelCommand } from '@/lib/drive';
import { wsService } from '@/lib/ws';

type Send = (payload: unknown) => void;

/**
 * Keeps the robot's dead-man timer fed. Only the latest wheel command is kept;
 * older values are dropped instead of queued.
 */
export function createDriveLink(send: Send, intervalMs = DRIVE_REPEAT_MS) {
  let current: WheelCommand | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let lastSent = 0;

  const flush = () => {
    if (!current) return;
    lastSent = Date.now();
    send(current);
  };

  const stopTimer = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };

  return {
    hold(command: WheelCommand) {
      current = { left: command.left, right: command.right };
      const now = Date.now();
      if (now - lastSent >= intervalMs) flush();
      if (!timer) timer = setInterval(flush, intervalMs);
    },
    release() {
      const wasDriving = current != null || timer != null;
      current = null;
      stopTimer();
      lastSent = 0;
      if (wasDriving) send({ command: 'STOP' });
    },
    dispose() {
      current = null;
      stopTimer();
    },
  };
}

export const driveLink = createDriveLink((payload) => {
  wsService.send(payload);
});
