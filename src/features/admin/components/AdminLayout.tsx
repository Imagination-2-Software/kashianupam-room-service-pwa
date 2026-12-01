import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BedDouble,
  Bell,
  ConciergeBell,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LiveRequestAlarmModal } from '@/features/admin/components/LiveRequestAlarmModal';
import { useAdminAuth } from '@/features/admin/context/AdminAuthContext';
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
    label: 'Rooms & QR',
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

export function AdminLayout() {
  const { activeMembership, activeHotelId, activeRole, fullName, memberships, setActiveHotelId, signOut } =
    useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: notifications = [] } = useQuery({
    queryKey: ['admin-notifications', activeHotelId],
    enabled: Boolean(activeHotelId),
    queryFn: async () => {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('hotel_id', activeHotelId!)
        .order('created_at', { ascending: false })
        .limit(15);
      return (data as NotificationItem[] | null) ?? [];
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
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [activeHotelId, queryClient]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAllRead = async () => {
    if (!activeHotelId || unreadCount === 0) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('hotel_id', activeHotelId)
      .eq('is_read', false);
    await queryClient.invalidateQueries({ queryKey: ['admin-notifications', activeHotelId] });
  };

  const visibleNav = NAV_ITEMS.filter(
    (item) => activeRole === 'super_admin' || (activeRole && item.roles.includes(activeRole))
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <img
            src={activeMembership?.hotels.logo_url || '/logo.png'}
            alt="Hotel Logo"
            className="h-9 w-9 rounded-xl bg-white object-contain p-0.5"
          />
          <div>
            <p className="text-sm font-semibold text-white">
              {activeMembership?.hotels.name || 'SmartStay'}
            </p>
            <p className="text-[11px] text-slate-400">Operations Center</p>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {memberships.length > 1 && (
        <div className="border-b border-slate-800 px-4 py-3">
          <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Active Property
          </label>
          <select
            value={activeMembership?.hotel_id ?? ''}
            onChange={(e) => setActiveHotelId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
          >
            {memberships.map((m) => (
              <option key={m.hotel_id} value={m.hotel_id}>
                {m.hotels.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 rounded-xl bg-slate-900 px-3 py-2.5">
          <p className="truncate text-sm font-medium text-white">{fullName || 'Hotel Staff'}</p>
          <p className="text-xs capitalize text-amber-400">
            {activeRole?.replace(/_/g, ' ') ?? 'Staff'}
          </p>
        </div>
        <button
          onClick={() => void signOut()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 sm:text-base">
                {activeMembership?.hotels.name ?? 'SmartStay Hotel'}
              </h2>
              <p className="hidden text-xs text-slate-500 sm:block">
                Real-Time Digital Concierge &amp; Room Service Console
              </p>
            </div>
          </div>

          <div className="relative flex items-center gap-3">
            <button
              onClick={() => setNotifOpen((o) => !o)}
              className="relative rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50"
              title="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 z-50 w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Notifications
                  </p>
                  {unreadCount > 0 && (
                    <button
                      onClick={() => void markAllRead()}
                      className="text-xs font-semibold text-amber-700 hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          setNotifOpen(false);
                          navigate(n.entity_type === 'food_order' ? '/admin/orders' : '/admin/requests');
                        }}
                        className={`w-full rounded-xl p-2.5 text-left transition hover:bg-slate-50 ${
                          !n.is_read ? 'bg-amber-50/60' : ''
                        }`}
                      >
                        <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{n.body}</p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {formatRelativeTime(n.created_at)}
                        </p>
                      </button>
                    ))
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
  );
}
