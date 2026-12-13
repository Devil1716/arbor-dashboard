import { LazyMotion, domAnimation, m } from 'motion/react';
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
      transition={{ duration: reduce ? 0 : 0.22, ease: 'easeOut' }}
    >
      <Outlet />
    </m.div>
  );
}

export function Layout() {
  return (
    <LazyMotion features={domAnimation} strict>
      <div className="flex min-h-dvh flex-col bg-[#090a0d] text-foreground">
        <TopBar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-3 sm:px-4">
          <PageBody />
        </main>
        <footer className="sticky bottom-0 z-30 border-t border-white/[0.07] bg-[#090a0d] pb-[env(safe-area-inset-bottom)]">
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
