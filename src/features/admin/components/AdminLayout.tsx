import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BedDouble,
  Bell,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ConciergeBell,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LiveRequestAlarmModal } from '@/features/admin/components/LiveRequestAlarmModal';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
import {
  dismissNotificationsForStaff,
  fetchStaffNotificationReceipts,
  markNotificationsReadForStaff,
} from '@/features/admin/lib/notificationReceipts';
import { formatRelativeTime } from '@/shared/lib/formatters';
import { supabase } from '@/shared/lib/supabaseClient';
import type { NotificationItem, StaffRole } from '@/shared/types/domain';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  roles: StaffRole[];
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/admin/dashboard',
    label: 'Overview',
    icon: LayoutDashboard,
    roles: ['super_admin', 'hotel_admin', 'receptionist', 'housekeeping_staff', 'restaurant_staff'],
  },
  {
    to: '/admin/requests',
    label: 'Service Requests',
    icon: ConciergeBell,
    roles: ['super_admin', 'hotel_admin', 'receptionist', 'housekeeping_staff'],
  },
  {
    to: '/admin/orders',
    label: 'Food Orders',
    icon: UtensilsCrossed,
    roles: ['super_admin', 'hotel_admin', 'receptionist', 'restaurant_staff'],
  },
  {
    to: '/admin/rooms',
    label: 'Rooms, Venues & QR',
    icon: BedDouble,
    roles: ['super_admin', 'hotel_admin', 'receptionist', 'housekeeping_staff'],
  },
  {
    to: '/admin/services',
    label: 'Services Catalog',
    icon: Sparkles,
    roles: ['super_admin', 'hotel_admin'],
  },
  {
    to: '/admin/menu',
    label: 'Food Menu',
    icon: UtensilsCrossed,
    roles: ['super_admin', 'hotel_admin', 'restaurant_staff'],
  },
  {
    to: '/admin/staff',
    label: 'Staff & Roles',
    icon: Users,
    roles: ['super_admin', 'hotel_admin'],
  },
  {
    to: '/admin/settings',
    label: 'Hotel Settings',
    icon: Settings,
    roles: ['super_admin', 'hotel_admin'],
  },
];

const ADMIN_THEME_KEY = 'smartstay_admin_theme';

export function AdminLayout() {
  const { activeMembership, activeHotelId, activeRole, fullName, memberships, user, setActiveHotelId, signOut } =
    useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(true);
  const [adminDark, setAdminDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ADMIN_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const toggleAdminTheme = () => {
    setAdminDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(ADMIN_THEME_KEY, next ? 'dark' : 'light');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const { data: notifState } = useQuery({
    queryKey: ['admin-notifications', activeHotelId, user?.id],
    enabled: Boolean(activeHotelId && user?.id),
    queryFn: async () => {
      const [{ data }, receipts] = await Promise.all([
        supabase
          .from('notifications')
          .select('*')
          .eq('hotel_id', activeHotelId!)
          .order('created_at', { ascending: false })
          .limit(25),
        fetchStaffNotificationReceipts(user!.id, activeHotelId!),
      ]);

      const raw = (data as NotificationItem[] | null) ?? [];
      const visible = raw.filter((n) => !receipts.dismissedIds.has(n.id));
      const readSet = receipts.readIds;
      return { visible, readSet };
    },
  });

  useEffect(() => {
    if (!activeHotelId) return;
    const channel = supabase
      .channel(`admin-notifs-${activeHotelId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `hotel_id=eq.${activeHotelId}` },
        () => void queryClient.invalidateQueries({ queryKey: ['admin-notifications', activeHotelId] })
      )
      .subscribe((status) => {
        setRealtimeConnected(status === 'SUBSCRIBED');
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeHotelId, queryClient]);

  const notifications = notifState?.visible ?? [];
  const readSet = notifState?.readSet ?? new Set<string>();
  const unreadCount = notifications.filter((n) => !readSet.has(n.id) && !n.is_read).length;

  const markAllRead = async () => {
    if (!activeHotelId || !user?.id || notifications.length === 0) return;
    await markNotificationsReadForStaff(
      user.id,
      activeHotelId,
      notifications.map((n) => n.id)
    );
    await queryClient.invalidateQueries({ queryKey: ['admin-notifications', activeHotelId] });
  };

  const dismissOne = async (id: string) => {
    if (!activeHotelId || !user?.id) return;
    await dismissNotificationsForStaff(user.id, activeHotelId, [id]);
    await queryClient.invalidateQueries({ queryKey: ['admin-notifications', activeHotelId] });
  };

  const dismissAll = async () => {
    if (!activeHotelId || !user?.id || notifications.length === 0) return;
    await dismissNotificationsForStaff(
      user.id,
      activeHotelId,
      notifications.map((n) => n.id)
    );
    await queryClient.invalidateQueries({ queryKey: ['admin-notifications', activeHotelId] });
  };

  const visibleNav = NAV_ITEMS.filter(
    (item) => activeRole === 'super_admin' || (activeRole && item.roles.includes(activeRole))
  );

  const renderSidebar = (collapsed = false) => (
    <div className="flex h-full flex-col border-r border-[#34353D] bg-[#101114] text-[#F7F4EE]">
      <div className="flex items-center justify-between border-b border-[#23242A] px-4 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={activeMembership?.hotels.logo_url || '/logo.png'}
            alt="Hotel Logo"
            className="h-9 w-9 shrink-0 rounded-xl bg-white object-contain p-0.5"
          />
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate font-serif text-sm font-bold text-[#F7F4EE]">
                {activeMembership?.hotels.name || 'Hotel Kashi Anupam'}
              </p>
              <p className="text-[11px] text-[#B9BBC5]">Operations Center</p>
            </div>
          )}
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-[#B9BBC5] hover:bg-[#23242A] lg:hidden"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {!collapsed && memberships.length > 1 && (
        <div className="border-b border-[#23242A] px-4 py-3">
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-[#B9BBC5]">
            Active Property
          </label>
          <select
            value={activeMembership?.hotel_id ?? ''}
            onChange={(e) => setActiveHotelId(e.target.value)}
            className="w-full rounded-lg border border-[#34353D] bg-[#1A1B20] px-2.5 py-1.5 text-xs text-[#F7F4EE]"
          >
            {memberships.map((m) => (
              <option key={m.hotel_id} value={m.hotel_id}>
                {m.hotels.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              title={collapsed ? item.label : undefined}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center ${collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'} rounded-xl py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-[#E2BD78] font-bold text-[#101114] shadow-sm'
                    : 'text-[#B9BBC5] hover:bg-[#1A1B20] hover:text-[#F7F4EE]'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-[#23242A] p-3">
        {!collapsed && (
          <div className="mb-2.5 rounded-xl bg-[#1A1B20] px-3 py-2.5">
            <p className="truncate text-sm font-medium text-[#F7F4EE]">{fullName || 'Hotel Staff'}</p>
            <p className="text-xs capitalize text-[#E2BD78]">
              {activeRole?.replace(/_/g, ' ') ?? 'Staff'}
            </p>
          </div>
        )}
        <button
          onClick={() => void signOut()}
          title="Sign Out"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#34353D] px-3 py-2 text-xs font-medium text-[#B9BBC5] transition hover:bg-[#1A1B20] hover:text-[#F7F4EE]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className={adminDark ? 'guest-dark' : ''}>
      <div className="flex min-h-screen bg-[#F8F7F4] text-[#211A18] transition-colors dark:bg-[#101114] dark:text-[#F7F4EE]">
        {/* Collapsible Desktop Sidebar */}
        <aside
          className={`no-print relative hidden shrink-0 transition-all duration-200 lg:block ${
            sidebarCollapsed ? 'w-[72px]' : 'w-64'
          }`}
        >
          {renderSidebar(sidebarCollapsed)}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute -right-3 top-6 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-[#E8E2DA] bg-white text-[#211A18] shadow-sm hover:bg-[#F8F7F4] dark:border-[#34353D] dark:bg-[#1A1B20] dark:text-[#F7F4EE]"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        </aside>

        {/* Mobile Drawer */}
        {sidebarOpen && (
          <div className="no-print fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-xs"
              onClick={() => setSidebarOpen(false)}
            />
            <aside className="relative z-10 w-64">{renderSidebar(false)}</aside>
          </div>
        )}

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E8E2DA] bg-white/95 px-4 backdrop-blur-md sm:px-6 dark:border-[#34353D] dark:bg-[#1A1B20]/95">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="rounded-lg border border-[#E8E2DA] p-2 text-[#211A18] hover:bg-[#F8F7F4] lg:hidden dark:border-[#34353D] dark:text-[#F7F4EE]"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h2 className="font-serif text-sm font-bold text-[#641B30] sm:text-base dark:text-[#E2BD78]">
                  {activeMembership?.hotels.name ?? 'Hotel Kashi Anupam'}
                </h2>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      realtimeConnected ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                    }`}
                  />
                  <p className="text-[11px] text-[#665E59] dark:text-[#B9BBC5]">
                    {realtimeConnected ? 'Live sync active' : 'Reconnecting live sync...'}
                  </p>
                </div>
              </div>
            </div>

            <div className="relative flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleAdminTheme}
                aria-label={adminDark ? 'Switch to light theme' : 'Switch to dark theme'}
                className="rounded-xl border border-[#E8E2DA] bg-white p-2 text-[#211A18] transition hover:bg-[#F8F7F4] dark:border-[#34353D] dark:bg-[#23242A] dark:text-[#E2BD78]"
              >
                {adminDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-xl border border-[#E8E2DA] bg-white p-2 text-[#211A18] transition hover:bg-[#F8F7F4] dark:border-[#34353D] dark:bg-[#23242A] dark:text-[#F7F4EE]"
                title="Notification Center"
                aria-label="Notification Center"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#641B30] px-1 text-[10px] font-bold text-white dark:bg-[#E2BD78] dark:text-[#101114]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border border-[#E8E2DA] bg-white p-3 shadow-2xl sm:w-96 dark:border-[#34353D] dark:bg-[#1A1B20]">
                  <div className="flex items-center justify-between border-b border-[#E8E2DA] pb-2 dark:border-[#34353D]">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#211A18] dark:text-[#F7F4EE]">
                      Notifications ({notifications.length})
                    </p>
                    <div className="flex items-center gap-2.5">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markAllRead()}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#641B30] hover:underline dark:text-[#E2BD78]"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark read
                        </button>
                      )}
                      {notifications.length > 0 && (
                        <button
                          type="button"
                          onClick={() => void dismissAll()}
                          className="text-[11px] font-semibold text-[#665E59] hover:underline dark:text-[#B9BBC5]"
                        >
                          Dismiss All
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 max-h-80 space-y-1.5 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-8 text-center text-xs text-[#665E59] dark:text-[#B9BBC5]">
                        No active notifications.
                      </p>
                    ) : (
                      notifications.map((n) => {
                        const isUnread = !readSet.has(n.id) && !n.is_read;
                        return (
                          <div
                            key={n.id}
                            className={`flex items-start justify-between gap-2 rounded-xl p-2.5 transition ${
                              isUnread
                                ? 'bg-[#F8E9ED]/70 dark:bg-[#302820]'
                                : 'hover:bg-[#F8F7F4] dark:hover:bg-[#23242A]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigate(
                                  n.entity_type === 'food_order'
                                    ? '/admin/orders'
                                    : '/admin/requests'
                                );
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <p className="text-xs font-semibold text-[#211A18] dark:text-[#F7F4EE]">
                                {n.title}
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-xs text-[#665E59] dark:text-[#B9BBC5]">
                                {n.body}
                              </p>
                              <p className="mt-1 text-[10px] text-[#665E59]/80 dark:text-[#B9BBC5]/70">
                                {formatRelativeTime(n.created_at)}
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => void dismissOne(n.id)}
                              aria-label="Dismiss notification"
                              className="rounded-lg p-1 text-[#665E59] hover:bg-black/5 dark:text-[#B9BBC5] dark:hover:bg-white/10"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6">
            <Outlet />
          </main>
        </div>
        <LiveRequestAlarmModal />
      </div>
    </div>
  );
}
