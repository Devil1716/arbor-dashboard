import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Map as MapIcon, Activity, Radio, Settings, Server } from 'lucide-react';
import { cn } from '@/lib/utils';

export const BottomNav: React.FC = () => {
  const navItems = [
    { to: "/", icon: Home, label: "Home" },
    { to: "/gps", icon: MapIcon, label: "GPS" },
    { to: "/sensors", icon: Activity, label: "Sensors" },
    { to: "/ros2", icon: Radio, label: "ROS2" },
    { to: "/status", icon: Server, label: "Status" },
    { to: "/settings", icon: Settings, label: "Settings" }
  ];

  return (
    <nav className="glass-panel-heavy rounded-2xl p-2 z-40 mx-auto w-full">
      <ul className="flex justify-around items-center">
        {navItems.map((item) => (
          <li key={item.to} className="flex-1">
            <NavLink
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center py-2 px-1 text-[10px] sm:text-xs transition-all duration-300 rounded-xl",
                  isActive 
                    ? "text-primary bg-white/10 shadow-[inset_0_1px_3px_rgba(255,255,255,0.2)] text-glow" 
                    : "text-muted-foreground/80 hover:text-primary hover:bg-white/5"
                )
              }
            >
              <item.icon className="w-5 h-5 mb-1" />
              <span>{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
};
