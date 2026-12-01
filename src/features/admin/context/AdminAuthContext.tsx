import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/shared/lib/supabaseClient';
import type { Hotel, StaffRole } from '@/shared/types/domain';

export interface StaffMembership {
  id: string;
  hotel_id: string;
  role: StaffRole;
  is_active: boolean;
  hotels: Hotel;
}

interface AdminAuthContextValue {
  session: Session | null;
  user: User | null;
  fullName: string | null;
  memberships: StaffMembership[];
  activeMembership: StaffMembership | null;
  activeHotelId: string | null;
  activeRole: StaffRole | null;
  loading: boolean;
  profileError: string | null;
  setActiveHotelId: (hotelId: string) => void;
  refreshMemberships: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [fullName, setFullName] = useState<string | null>(null);
  const [memberships, setMemberships] = useState<StaffMembership[]>([]);
  const [activeHotelId, setActiveHotelId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  const loadStaffProfile = useCallback(async (userId: string) => {
    setProfileError(null);
    const [{ data: profile }, { data: huRows, error: huError }] = await Promise.all([
      supabase.from('user_profiles').select('full_name').eq('id', userId).maybeSingle(),
      supabase
        .from('hotel_users')
        .select('id, hotel_id, role, is_active, hotels(*)')
        .eq('user_id', userId)
        .eq('is_active', true),
    ]);

    if (huError) {
      console.error('Failed to load hotel_users:', huError);
      setProfileError(huError.message);
    }

    setFullName(profile?.full_name ?? null);
    const list = ((huRows as unknown as StaffMembership[] | null) ?? []).filter((m) => m.hotels);
    setMemberships(list);
    setActiveHotelId((prev) => {
      if (prev && list.some((m) => m.hotel_id === prev)) return prev;
      return list[0]?.hotel_id ?? null;
    });
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        loadStaffProfile(data.session.user.id).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (nextSession?.user) {
        loadStaffProfile(nextSession.user.id).finally(() => setLoading(false));
      } else {
        setMemberships([]);
        setActiveHotelId(null);
        setFullName(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadStaffProfile]);

  const refreshMemberships = useCallback(async () => {
    if (session?.user) {
      await loadStaffProfile(session.user.id);
    }
  }, [session, loadStaffProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const activeMembership =
    memberships.find((m) => m.hotel_id === activeHotelId) ?? memberships[0] ?? null;

  return (
    <AdminAuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        fullName,
        memberships,
        activeMembership,
        activeHotelId: activeMembership?.hotel_id ?? null,
        activeRole: activeMembership?.role ?? null,
        loading,
        profileError,
        setActiveHotelId,
        refreshMemberships,
        signOut,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
}
