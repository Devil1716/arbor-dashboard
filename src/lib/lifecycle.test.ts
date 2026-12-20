import { describe, expect, it, vi } from 'vitest';
import { bindLinkLifecycle, type LifecycleEnv } from '@/lib/lifecycle';

function createEnv() {
  const docListeners = new Set<() => void>();
  const winListeners = new Map<string, Set<() => void>>();
  let appCb: ((active: boolean) => void) | null = null;
  const env: LifecycleEnv & {
    fireVis: () => void;
    fire: (type: string) => void;
    fireApp: (active: boolean) => void;
    visibilityState: string;
  } = {
    visibilityState: 'hidden',
    document: {
      get visibilityState() {
        return env.visibilityState;
      },
      addEventListener: (_type: string, listener: () => void) => {
        docListeners.add(listener);
      },
      removeEventListener: (_type: string, listener: () => void) => {
        docListeners.delete(listener);
      },
    },
    window: {
      addEventListener: (type: string, listener: () => void) => {
        let set = winListeners.get(type);
        if (!set) {
          set = new Set();
          winListeners.set(type, set);
        }
        set.add(listener);
      },
      removeEventListener: (type: string, listener: () => void) => {
        winListeners.get(type)?.delete(listener);
      },
    },
    subscribeAppState: async (cb) => {
      appCb = cb;
      return () => {
        appCb = null;
      };
    },
    fireVis: () => docListeners.forEach((fn) => fn()),
    fire: (type: string) => winListeners.get(type)?.forEach((fn) => fn()),
    fireApp: (active: boolean) => appCb?.(active),
  };
  return env;
}

describe('link lifecycle', () => {
  it('resumes on foreground, app resume, and network changes', async () => {
    const service = {
      onForeground: vi.fn(),
      onNetworkOnline: vi.fn(),
      onNetworkOffline: vi.fn(),
    };
    const env = createEnv();
    const unbind = bindLinkLifecycle(service, env);
    await Promise.resolve();

    env.visibilityState = 'hidden';
    env.fireVis();
    expect(service.onForeground).not.toHaveBeenCalled();

    env.visibilityState = 'visible';
    env.fireVis();
    env.fire('online');
    env.fire('offline');
    env.fireApp(false);
    env.fireApp(true);

    expect(service.onForeground).toHaveBeenCalledTimes(2);
    expect(service.onNetworkOnline).toHaveBeenCalledTimes(1);
    expect(service.onNetworkOffline).toHaveBeenCalledTimes(1);

    unbind();
    env.fire('online');
    expect(service.onNetworkOnline).toHaveBeenCalledTimes(1);
  });
});
