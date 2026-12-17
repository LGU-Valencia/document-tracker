import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Bell, LogOut, RefreshCw, User as UserIcon, Settings as SettingsIcon, X } from 'lucide-react';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { usePresence } from '@/hooks/usePresence';
import { useAuth, useCurrentUser } from '@/features/authentication/hooks/useAuth';
import { Avatar } from '@/components/ui/Avatar';
import { Dropdown } from '@/components/ui/Dropdown';
import { ModuleSwitch } from '@/components/layout/ModuleSwitch';
import { ROLE_LABELS, ALL_ROLES, ROLE_SHORT_LABELS } from '@/constants';
import { useOfficeLookup } from '@/hooks/useLookups';
import { useRecentNotifications } from '@/features/notifications/hooks/useRecentNotifications';
import { useUnreadNotifications } from '@/features/notifications/hooks/useUnreadNotifications';
import { formatRelative, cn } from '@/lib/utils';
import type { UserRole } from '@/types';

interface HeaderProps {
  onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const user = useCurrentUser();
  const { logout, switchRole, switchUser, allSwitchableUsers } = useAuth();
  const officeById = useOfficeLookup();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const notif = usePresence(notifOpen, 110);
  const switcher = usePresence(switcherOpen, 110);
  const bellRef = useRef<HTMLButtonElement>(null);
  const switcherBtnRef = useRef<HTMLButtonElement>(null);
  const notifPanelId = 'header-recent-notifications';
  const {
    items: notifications,
    loading: notificationsLoading,
    error: notificationsError,
    refresh: refreshNotifications,
    markRead,
  } = useRecentNotifications(notifOpen);
  const { unreadCount, setUnreadCount } = useUnreadNotifications(true);

  // Escape closes the recent-notifications popover and returns focus to the bell.
  useEffect(() => {
    if (!notifOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotifOpen(false);
        bellRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [notifOpen]);

  // Escape closes the development user switcher and returns focus to its button.
  useEffect(() => {
    if (!switcherOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSwitcherOpen(false);
        switcherBtnRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [switcherOpen]);

  const roleItems = ALL_ROLES.map(role => ({
    id: role,
    label: <span className="font-medium">{ROLE_SHORT_LABELS[role]}</span>,
    description: ROLE_LABELS[role],
    role,
  }));

  const handleRoleSwitch = (role: UserRole) => {
    switchRole(role);
    setSwitcherOpen(false);
    navigate('/dashboard');
  };

  const handleSearchSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    const term = searchTerm.trim();
    setMobileSearchOpen(false);
    if (term) {
      navigate(`/documents?search=${encodeURIComponent(term)}`);
    } else {
      navigate('/documents');
    }
  };

  return (
    <header className="sticky top-0 z-20 bg-white border-b border-slate-200 h-16 px-3 sm:px-6 flex items-center gap-2 sm:gap-3 w-full justify-between">
      <SidebarTrigger className="lg:hidden h-9 w-9 -ml-1 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" aria-label="Open menu" />

      {/* Search Bar Container */}
      <form onSubmit={handleSearchSubmit} className="hidden md:flex flex-1 min-w-0 max-w-xl">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Search documents, tracking numbers, senders…"
            className="w-full h-10 pl-9 pr-3 rounded-md border border-slate-300 bg-white text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
          />
        </div>
      </form>

      {mobileSearchOpen && (
        <form onSubmit={handleSearchSubmit} className="ui-fade-in flex md:hidden flex-1 min-w-0 items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Search documents…"
              autoFocus
              className="w-full h-10 pl-9 pr-3 rounded-md border border-slate-300 bg-white text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500/30 focus:border-brand-500"
            />
          </div>
          <button
            type="button"
            onClick={() => setMobileSearchOpen(false)}
            className="inline-flex items-center justify-center w-9 h-9 rounded-md hover:bg-slate-100 text-slate-600 shrink-0 transition-colors duration-150"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </form>
      )}

      {/* Far Right Action Icons (ml-auto pushes everything to the extreme right) */}
      <div className={cn('items-center gap-1 sm:gap-2 shrink-0 ml-auto', mobileSearchOpen ? 'hidden md:flex' : 'flex')}>

        <button
          type="button"
          onClick={() => setMobileSearchOpen(true)}
          className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-md hover:bg-slate-100 text-slate-600 transition-colors duration-150"
          aria-label="Search"
        >
          <Search className="w-5 h-5" />
        </button>

        <ModuleSwitch />

        <button
          ref={switcherBtnRef}
          type="button"
          onClick={() => setSwitcherOpen(s => !s)}
          aria-expanded={switcherOpen}
          aria-haspopup="dialog"
          className="xl:hidden inline-flex items-center justify-center w-9 h-9 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700 transition-colors duration-150"
          aria-label="Switch user role"
          title={`Switch role (current: ${ROLE_SHORT_LABELS[user.role]})`}
        >
          <RefreshCw className="w-4 h-4" />
        </button>

        <div className="relative">
          <button
            ref={bellRef}
            type="button"
            onClick={() => setNotifOpen(o => !o)}
            aria-expanded={notifOpen}
            aria-haspopup="true"
            aria-controls={notif.mounted ? notifPanelId : undefined}
            aria-label={
              notificationsError
                ? 'Notifications (could not load recent items)'
                : unreadCount > 0
                  ? `Notifications, ${unreadCount} unread`
                  : 'Notifications'
            }
            className="relative w-9 h-9 rounded-md hover:bg-slate-100 flex items-center justify-center text-slate-600 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span
                className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-semibold leading-none inline-flex items-center justify-center border border-white"
                aria-hidden="true"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {notif.mounted && (
            <>
              <div
                className={cn('fixed inset-0 z-30', notif.state === 'closed' && 'pointer-events-none')}
                onClick={() => setNotifOpen(false)}
                aria-hidden="true"
              />
              <div
                id={notifPanelId}
                role="dialog"
                aria-label="Recent notifications"
                className={cn(
                  'absolute right-0 mt-2 w-[360px] max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-lg z-40 overflow-hidden shadow-md origin-top-right',
                  'max-h-[min(560px,calc(100dvh-5rem))] max-h-[min(560px,calc(100vh-5rem))] flex flex-col',
                  notif.state === 'closed' ? 'ui-menu-out pointer-events-none' : 'ui-menu-in'
                )}
              >
                <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-900">Notifications</p>
                  <Link
                    to="/notifications"
                    onClick={() => setNotifOpen(false)}
                    className="rounded text-xs text-brand-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    View all
                  </Link>
                </div>
                <div className="flex-1 overflow-y-auto scrollbar-thin">
                  {notificationsLoading && notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center" role="status" aria-live="polite">
                      <p className="text-sm text-slate-500">Loading notifications…</p>
                    </div>
                  ) : notificationsError && notifications.length === 0 ? (
                    <div className="px-4 py-6 text-center" role="alert">
                      <p className="text-sm text-rose-700">{notificationsError}</p>
                      <button
                        type="button"
                        onClick={() => void refreshNotifications()}
                        className="mt-2 rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                      >
                        Try again
                      </button>
                    </div>
                  ) : notifications.length === 0 ? (
                    <p className="px-4 py-8 text-sm text-slate-500 text-center">No notifications</p>
                  ) : (
                    <>
                      {notificationsError && (
                        <div
                          className="ui-fade-in flex items-center justify-between gap-2 border-b border-rose-100 bg-rose-50 px-4 py-2 text-xs text-rose-700"
                          role="alert"
                        >
                          <span>{notificationsError}</span>
                          <button
                            type="button"
                            onClick={() => void refreshNotifications()}
                            className="shrink-0 rounded border border-rose-200 bg-white px-2 py-0.5 font-medium text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                          >
                            Retry
                          </button>
                        </div>
                      )}
                      {notifications.map(n => (
                        <Link
                          key={n.id}
                          to={n.link || '/notifications'}
                          onClick={() => {
                            setNotifOpen(false);
                            if (!n.read) {
                              void markRead(n.id);
                              setUnreadCount(c => Math.max(0, c - 1));
                            }
                          }}
                          className={cn(
                            'ui-fade-in flex items-start gap-3 px-4 py-3 border-b border-slate-100 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500',
                            n.read
                              ? 'bg-white hover:bg-slate-50'
                              : 'bg-brand-50/40 hover:bg-brand-50/70',
                          )}
                        >
                          <span
                            className={cn(
                              'w-2 h-2 mt-1.5 rounded-full shrink-0',
                              n.read ? 'bg-slate-300' : 'bg-brand-500',
                            )}
                            aria-hidden="true"
                          />
                          <span className="flex-1 min-w-0">
                            <span className="flex items-center gap-2">
                              <span
                                className={cn(
                                  'truncate text-sm',
                                  n.read ? 'font-medium text-slate-700' : 'font-semibold text-slate-900',
                                )}
                              >
                                {n.title}
                              </span>
                              {!n.read && (
                                <span className="shrink-0 rounded bg-brand-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-700">
                                  New
                                </span>
                              )}
                            </span>
                            {!n.read && <span className="sr-only">Unread notification.</span>}
                            <span className={cn('mt-0.5 line-clamp-2 text-xs', n.read ? 'text-slate-500' : 'text-slate-700')}>
                              {n.message}
                            </span>
                            <time
                              dateTime={n.createdAt}
                              title={new Date(n.createdAt).toLocaleString()}
                              className="mt-1 block text-[11px] text-slate-400"
                            >
                              {formatRelative(n.createdAt)}
                            </time>
                          </span>
                        </Link>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        {/* User Avatar Dropdown on Full Right */}
        <Dropdown
          align="right"
          trigger={
            <button
              type="button"
              className="flex items-center justify-center w-9 h-9 rounded-md hover:bg-slate-100 transition-colors"
              aria-label="User menu"
              title="User menu"
            >
              <Avatar name={user.fullName} color={user.avatarColor} size="md" />
            </button>
          }
          items={[
            {
              id: 'profile',
              label: 'My Profile',
              icon: <UserIcon className="w-4 h-4" />,
              onClick: () => navigate('/settings'),
            },
            {
              id: 'settings',
              label: 'Settings',
              icon: <SettingsIcon className="w-4 h-4" />,
              onClick: () => navigate('/settings'),
            },
            { id: 'd-1', label: '', divider: true },
            {
              id: 'office',
              label: (
                <div className="flex flex-col">
                  <span className="text-xs text-slate-500">Office</span>
                  <span className="font-semibold text-slate-900">{user.officeName ?? 'Unassigned'}</span>
                </div>
              ),
              onClick: () => {},
            },
            { id: 'd-2', label: '', divider: true },
            {
              id: 'logout',
              label: 'Sign Out',
              icon: <LogOut className="w-4 h-4" />,
              destructive: true,
              onClick: () => {
                logout();
                navigate('/login');
              },
            },
          ]}
        />
      </div>

      {switcher.mounted && (
        <>
          <div
            className={cn(
              'fixed inset-0 z-40 bg-slate-900/30',
              switcher.state === 'closed' ? 'ui-backdrop-out pointer-events-none' : 'ui-backdrop-in'
            )}
            onClick={() => setSwitcherOpen(false)}
          />
          <div
            className={cn(
              'fixed top-16 right-3 sm:right-4 z-50 w-[420px] max-w-[calc(100vw-1.5rem)] bg-white border border-slate-200 rounded-lg overflow-hidden shadow-md origin-top-right',
              'max-h-[min(620px,calc(100dvh-5rem))] max-h-[min(620px,calc(100vh-5rem))] flex flex-col',
              switcher.state === 'closed' ? 'ui-menu-out pointer-events-none' : 'ui-menu-in'
            )}
          >
            <div className="px-4 py-3 border-b border-slate-200 bg-amber-50 border-amber-200">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-amber-700" />
                <p className="text-sm font-semibold text-amber-900">Development User Switcher</p>
              </div>
              <p className="text-xs text-amber-800 mt-1">Switch between roles to test RBAC and features.</p>
            </div>

            <div className="px-4 py-3 flex-1 overflow-y-auto scrollbar-thin">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">By Role</p>
              <div className="grid grid-cols-1 gap-1.5">
                {roleItems.map(item => {
                  const sampleUser = allSwitchableUsers.find(u => u.role === item.role);
                  if (!sampleUser) return null;
                  const active = sampleUser.role === user.role;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleRoleSwitch(item.role)}
                      className={`flex items-center gap-3 w-full p-2.5 rounded-md border text-left transition-colors ${
                        active
                          ? 'bg-brand-50 border-brand-300'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Avatar name={sampleUser.fullName} color={sampleUser.avatarColor} size="sm" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{item.label}</p>
                        <p className="text-xs text-slate-500 truncate">{item.description}</p>
                      </div>
                      {active && (
                        <span className="text-[10px] font-semibold text-brand-700 bg-brand-100 px-2 py-0.5 rounded">
                          ACTIVE
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mt-4 mb-2">By User</p>
              <div className="max-h-[240px] overflow-y-auto scrollbar-thin border border-slate-200 rounded-md">
                {allSwitchableUsers.map(u => {
                  const active = u.id === user.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        switchUser(u.id);
                        setSwitcherOpen(false);
                        navigate('/dashboard');
                      }}
                      className={`flex items-center gap-3 w-full px-3 py-2 text-left border-b border-slate-100 last:border-0 transition-colors ${
                        active ? 'bg-brand-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <Avatar name={u.fullName} color={u.avatarColor} size="sm" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{u.fullName}</p>
                        <p className="text-[11px] text-slate-500 truncate">{ROLE_LABELS[u.role]} · {officeById(u.officeId)?.code}</p>
                      </div>
                      {active && <span className="text-[10px] font-semibold text-brand-700">ACTIVE</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </header>
  );
}
