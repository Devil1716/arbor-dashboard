import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDriveLink } from '@/lib/driveLink';

describe('drive link', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('resends the latest wheel command and sends STOP on release', () => {
    vi.useFakeTimers();
    const sent: unknown[] = [];
    const link = createDriveLink((payload) => sent.push(payload), 120);

    link.hold({ left: 40, right: 40 });
    link.hold({ left: 80, right: 20 });
    expect(sent).toEqual([{ left: 40, right: 40 }]);

    vi.advanceTimersByTime(120);
    expect(sent.at(-1)).toEqual({ left: 80, right: 20 });

    link.release();
    expect(sent.at(-1)).toEqual({ command: 'STOP' });
    const count = sent.length;
    vi.advanceTimersByTime(400);
    expect(sent).toHaveLength(count);
    link.dispose();
  });
});