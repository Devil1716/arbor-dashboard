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
      transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 360, damping: 30 }}
    >
      <Outlet />
    </m.div>
  );
}

export function Layout() {
  return (
    <LazyMotion features={domLayout} strict>
      <div className="relative flex min-h-dvh flex-col bg-[#050608] text-foreground">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-72"
          style={{ background: 'radial-gradient(ellipse at 50% 0%, rgba(16,185,129,0.09), transparent 60%)' }}
        />
        <TopBar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-3 sm:px-4">
          <PageBody />
        </main>
        <footer className="sticky bottom-0 z-30 border-t border-white/[0.08] bg-[#050608] pb-[env(safe-area-inset-bottom)]">
          <EStopBanner />
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-2 px-3">
            <BottomNav />
            <EmergencyStop />
          </div>
        </footer>
      </div>
    </LazyMotion>
  );
}
