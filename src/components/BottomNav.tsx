import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';

export const BottomNav: React.FC = () => {
  const navItems = [
    { to: "/", icon: Home, label: "Home" },
    { to: "/settings", icon: Settings, label: "Settings" }
  ];

  return (
    <nav className="bg-[#1a1c23] shadow-[0_-4px_24px_rgba(0,0,0,0.8)] rounded-full p-2 mx-6 mb-4 mt-auto border border-white/5 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-primary/10 via-transparent to-primary/10 opacity-30 pointer-events-none" />
      <ul className="flex justify-around items-center relative z-10 gap-2">
        {navItems.map((item) => (
          <li key={item.to} className="flex-1">
            <NavLink
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "flex items-center justify-center gap-2 py-3 px-4 text-xs font-bold uppercase tracking-widest transition-all duration-300 rounded-full",
                  isActive 
                    ? "text-black bg-primary shadow-[0_0_16px_rgba(14,165,233,0.4)]" 
                    : "text-muted-foreground hover:text-white hover:bg-white/5"
                )
              }
            >
              <item.icon className={cn("w-5 h-5", item.to === '/' ? '' : 'animate-pulse-slow')} />
              <span>{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};
