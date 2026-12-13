import { NavLink } from 'react-router-dom';
import { Home, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SlidePill } from '@/components/motion-ui';

const ITEMS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function BottomNav() {
  return (
    <nav className="flex flex-1 items-stretch gap-1" aria-label="Primary">
      {ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          className={({ isActive }) =>
            cn(
              'relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium uppercase tracking-[0.14em]',
              isActive ? 'text-white' : 'text-zinc-500',
            )
          }
        >
          {({ isActive }) => (
            <>
              {isActive ? <SlidePill id="nav-active-pill" className="rounded-xl bg-white/10" /> : null}
              <item.icon className="relative h-4 w-4" />
              <span className="relative">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
