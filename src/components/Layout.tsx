import { LazyMotion, domLayout, m } from 'motion/react';
import { Outlet, useLocation } from 'react-router-dom';
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion';
import { BottomNav } from '@/components/BottomNav';
import { EmergencyStop, EStopBanner } from '@/components/EmergencyStop';
import { TopBar } from '@/components/TopBar';

function PageBody() {
  const location = useLocation();
  const reduce = usePrefersReducedMotion();
  return (
    <m.div
      key={location.pathname}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 400, damping: 32 }}
    >
      <Outlet />
    </m.div>
  );
}

export function Layout() {
  return (
    <LazyMotion features={domLayout} strict>
      <div className="relative flex min-h-dvh flex-col bg-black text-white">
        <TopBar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4">
          <PageBody />
        </main>
        <footer className="sticky bottom-0 z-30 bg-black px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
          <EStopBanner />
          <div className="mx-auto flex w-full max-w-6xl items-center justify-center gap-3">
            <div className="flex h-[52px] w-[240px] items-center rounded-full border border-white/10 bg-[#1C1C1E] px-1">
              <BottomNav />
            </div>
            <EmergencyStop />
          </div>
        </footer>
      </div>
    </LazyMotion>
  );
}
