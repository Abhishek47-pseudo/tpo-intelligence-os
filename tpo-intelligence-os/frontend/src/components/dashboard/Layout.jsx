import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Briefcase, Users, LogOut, Cpu, Radio } from 'lucide-react';
import { useAuth } from '../../lib/auth.jsx';
import AgentFeedPanel from './AgentFeedPanel.jsx';
import { useState } from 'react';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Command Center' },
  { to: '/drives', icon: Briefcase, label: 'Placement Drives' },
  { to: '/students', icon: Users, label: 'Student Vault' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [feedOpen, setFeedOpen] = useState(false);

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 flex-shrink-0 bg-surface border-r border-border flex flex-col">
        {/* Logo */}
        <div className="h-14 flex items-center px-5 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-md bg-accent/20 flex items-center justify-center">
              <Cpu size={14} className="text-accent" />
            </div>
            <span className="font-display text-sm font-700 tracking-tight text-foreground">TPO<span className="text-accent"> OS</span></span>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {navItems.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-all duration-150 ${
                  isActive
                    ? 'bg-accent/10 text-accent font-medium'
                    : 'text-foreground-dim hover:text-foreground hover:bg-white/5'
                }`
              }
            >
              <Icon size={15} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Live Feed Toggle */}
        <div className="px-3 pb-2">
          <button
            onClick={() => setFeedOpen((p) => !p)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-foreground-dim hover:text-foreground hover:bg-white/5 transition-all"
          >
            <Radio size={15} className={feedOpen ? 'text-accent animate-pulse' : ''} />
            Live Agent Feed
            {feedOpen && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />}
          </button>
        </div>

        {/* User */}
        <div className="px-3 py-3 border-t border-border">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-full bg-accent/20 flex items-center justify-center text-xs font-medium text-accent uppercase">
              {user?.name?.[0] || user?.email?.[0] || 'U'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-foreground truncate">{user?.name || user?.email}</p>
              <p className="text-[10px] uppercase tracking-wider font-semibold text-accent mt-0.5">{user?.role || 'TPO'}</p>
            </div>
            <button onClick={() => { logout(); navigate('/login'); }} className="text-muted hover:text-foreground transition-colors">
              <LogOut size={13} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>

      {/* Agent Feed Drawer */}
      {feedOpen && (
        <AgentFeedPanel onClose={() => setFeedOpen(false)} />
      )}
    </div>
  );
}
