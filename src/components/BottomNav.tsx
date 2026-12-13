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
    <nav className="flex h-full w-full items-stretch gap-1" aria-label="Primary">
      {ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          className={({ isActive }) =>
            cn(
              'relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-medium uppercase tracking-[0.12em]',
              isActive ? 'text-white' : 'text-[#8E8E93]',
            )
          }
        >
          {({ isActive }) => (
            <>
              {isActive ? <SlidePill id="nav-active-pill" className="rounded-full bg-[#2C2C2E]" /> : null}
              <item.icon className="relative h-4 w-4" />
              <span className="relative">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
