import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EmergencyStop } from './EmergencyStop';

export const BottomNav: React.FC = () => {
  const navItems = [
    { to: "/", icon: Home, label: "Home" },
    { to: "/settings", icon: Settings, label: "Settings" }
  ];

  return (
    <nav className="glass-panel rounded-2xl p-1.5 shadow-[0_-8px_32px_rgba(0,0,0,0.55)] flex items-center gap-1.5">
      {navItems.map((item, index) => (
        <React.Fragment key={item.to}>
          <NavLink
            to={item.to}
            className={({ isActive }) =>
              cn(
                "flex-1 min-h-11 px-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all duration-200",
                "flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                isActive
                  ? "text-primary-foreground bg-primary shadow-[0_0_16px_rgba(0,212,230,0.35)]"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/5",
              )
            }
          >
            <item.icon className="w-5 h-5" />
            <span>{item.label}</span>
          </NavLink>
          {index === 0 && <EmergencyStop />}
        </React.Fragment>
      ))}
    </nav>
  );
};
