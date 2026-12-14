import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  FileText,
  Handshake,
  FolderOpen,
  Bell,
  Users,
  UserCircle,
  LogOut,
  Menu,
  X,
  MessageSquare,
  ShieldAlert,
  CreditCard,
  Mail,
  ShieldCheck,
  Moon,
  Sun,
} from 'lucide-react';
import { chatApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Badge } from './UI';

export function Layout() {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);

  useEffect(() => {
    if (!user) {
      setUnreadChat(0);
      return;
    }
    chatApi
      .unreadCount()
      .then((r) => setUnreadChat(r.unread_count))
      .catch(() => {});
  }, [user]);

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, auth: true },
    { to: '/jobs', label: 'Jobs Board', icon: Briefcase, auth: false },
    { to: '/talent', label: 'Find Talent', icon: Users, auth: false },
    { to: '/proposals', label: 'Proposals', icon: FileText, auth: true },
    { to: '/invitations', label: 'Invitations', icon: Mail, auth: true },
    { to: '/contracts', label: 'Contracts', icon: Handshake, auth: true },
    { to: '/chat', label: 'Messages', icon: MessageSquare, auth: true, badge: unreadChat },
    { to: '/payments', label: 'Ledger', icon: CreditCard, auth: true },
    { to: '/disputes', label: 'Disputes', icon: ShieldAlert, auth: true },
    { to: '/files', label: 'Vault', icon: FolderOpen, auth: true },
    { to: '/notifications', label: 'Alerts', icon: Bell, auth: true },
    { to: '/profile', label: 'Profile', icon: UserCircle, auth: true },
    ...(user?.role === 'ADMIN'
      ? [{ to: '/admin', label: 'Admin', icon: ShieldCheck, auth: true }]
      : []),
  ].filter((item) => !item.auth || !!user);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex">
      {/* Editorial Atelier Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-[var(--bg-surface)]/95 backdrop-blur-sm border-r border-[var(--border-hairline)] sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-forest)] text-[#fffdf9] font-display font-bold text-lg flex items-center justify-center shadow-xs relative">
              A
              <span className="w-2 h-2 rounded-full bg-[var(--accent-vermilion)] absolute -top-0.5 -right-0.5 ring-2 ring-[var(--bg-surface)]" />
            </div>
            <div>
              <p className="font-display font-semibold text-lg text-[var(--ink-primary)] leading-none">
                Atelier
              </p>
              <p className="font-mono-data text-[10px] uppercase tracking-widest text-[var(--ink-muted)] mt-1">
                Talent Ledger
              </p>
            </div>
          </Link>
          <button
            onClick={toggle}
            title={dark ? 'Light paper theme' : 'Obsidian dark theme'}
            className="p-2 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)] transition"
          >
            {dark ? <Sun className="w-4 h-4 text-[var(--accent-ochre)]" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {navItems.map(({ to, label, icon: Icon, badge }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-[var(--accent-forest-soft)] text-[var(--accent-forest)] font-semibold'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="w-4 h-4" />
                {label}
              </span>
              {badge ? (
                <span className="font-mono-data px-2 py-0.5 text-[10px] font-semibold rounded-full bg-[var(--accent-vermilion)] text-white">
                  {badge}
                </span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-[var(--border-hairline)]">
          {user ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.full_name || user.email}
                    className="w-9 h-9 rounded-full object-cover border border-[var(--border-hairline)]"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[var(--accent-forest-soft)] text-[var(--accent-forest)] font-display font-bold flex items-center justify-center text-sm">
                    {(user.full_name || user.email)[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--ink-primary)] truncate">
                    {user.full_name || user.email}
                  </p>
                  <Badge variant={user.role === 'ADMIN' ? 'warning' : user.role === 'CLIENT' ? 'info' : 'success'}>
                    {user.role}
                  </Badge>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[var(--ink-secondary)] hover:text-[var(--accent-vermilion)] hover:bg-[var(--accent-vermilion-soft)] transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link to="/login" className="btn-primary w-full text-center px-4 py-2 text-sm">
                Sign In
              </Link>
              <Link to="/register" className="btn-ghost w-full text-center px-4 py-2 text-sm">
                Create Account
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur-sm border-b border-[var(--border-hairline)] px-4 py-3 flex items-center justify-between">
          <Link to="/" className="font-display font-semibold text-lg flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-[var(--accent-forest)] text-white text-sm font-bold flex items-center justify-center">
              A
            </span>
            Atelier
          </Link>
          <div className="flex items-center gap-1">
            <button onClick={toggle} className="p-2 rounded-lg text-[var(--ink-muted)]">
              {dark ? <Sun className="w-4 h-4 text-[var(--accent-ochre)]" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="p-2 rounded-lg text-[var(--ink-secondary)]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </header>

        {mobileOpen && (
          <div className="lg:hidden bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] px-4 py-3 space-y-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium ${
                    isActive
                      ? 'bg-[var(--accent-forest-soft)] text-[var(--accent-forest)]'
                      : 'text-[var(--ink-secondary)]'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
            {user ? (
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-[var(--accent-vermilion)]"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            ) : (
              <div className="pt-2 flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary flex-1 text-center py-2 text-sm"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="btn-ghost flex-1 text-center py-2 text-sm"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        )}

        <main className="flex-1 p-5 sm:p-7 lg:p-10 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
