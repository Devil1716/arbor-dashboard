export interface LinkLifecycle {
  onForeground(): void;
  onNetworkOnline(): void;
  onNetworkOffline(): void;
}

interface Listenable {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

export interface LifecycleEnv {
  document: Listenable & { visibilityState: string };
  window: Listenable;
  subscribeAppState?: (cb: (isActive: boolean) => void) => Promise<() => void>;
}

export async function subscribeCapacitorAppState(cb: (isActive: boolean) => void): Promise<() => void> {
  const { Capacitor } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) return () => {};
  const { App } = await import('@capacitor/app');
  const handle = await App.addListener('appStateChange', (state) => {
    cb(state.isActive);
  });
  return () => {
    void handle.remove();
  };
}

export function defaultLifecycleEnv(): LifecycleEnv {
  return {
    document,
    window,
    subscribeAppState: subscribeCapacitorAppState,
  };
}

export function bindLinkLifecycle(service: LinkLifecycle, env: LifecycleEnv = defaultLifecycleEnv()): () => void {
  const onVisible = () => {
    if (env.document.visibilityState === 'visible') service.onForeground();
  };
  const onOnline = () => service.onNetworkOnline();
  const onOffline = () => service.onNetworkOffline();

  env.document.addEventListener('visibilitychange', onVisible);
  env.window.addEventListener('online', onOnline);
  env.window.addEventListener('offline', onOffline);

  let removeApp: (() => void) | undefined;
  let cancelled = false;
  if (env.subscribeAppState) {
    void env.subscribeAppState((active) => {
      if (active) service.onForeground();
    }).then((unsubscribe) => {
      if (cancelled) unsubscribe();
      else removeApp = unsubscribe;
    });
  }

  return () => {
    cancelled = true;
    env.document.removeEventListener('visibilitychange', onVisible);
    env.window.removeEventListener('online', onOnline);
    env.window.removeEventListener('offline', onOffline);
    removeApp?.();
  };
}
