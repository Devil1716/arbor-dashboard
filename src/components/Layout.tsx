import { LazyMotion, domLayout } from 'motion/react';
import { Outlet } from 'react-router-dom';

export function Layout() {
  return (
    <LazyMotion features={domLayout} strict>
      <div className="h-dvh w-screen overflow-hidden bg-black text-white">
        <Outlet />
      </div>
    </LazyMotion>
  );
}
