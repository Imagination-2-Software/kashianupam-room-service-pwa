import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createGuestSupabaseClient } from '@/shared/lib/supabaseClient';
import type { FoodItem, GuestSessionContext as GuestSessionData } from '@/shared/types/domain';

export interface CartItem {
  foodItem: FoodItem;
  quantity: number;
}

interface GuestContextValue {
  session: GuestSessionData | null;
  guestSupabase: SupabaseClient | null;
  setSession: (data: GuestSessionData) => void;
  clearSession: () => void;
  cart: CartItem[];
  addToCart: (foodItem: FoodItem, delta?: number) => void;
  setCartQuantity: (foodItemId: string, quantity: number) => void;
  clearCart: () => void;
  cartCount: number;
  cartSubtotal: number;
}

const STORAGE_KEY = 'smartstay_guest_session_v1';

const GuestContext = createContext<GuestContextValue | null>(null);

function loadStoredSession(): GuestSessionData | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuestSessionData;
    if (!parsed?.jwt || !parsed.expiresAt || parsed.expiresAt <= Date.now()) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function GuestSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<GuestSessionData | null>(loadStoredSession);
  const [cart, setCart] = useState<CartItem[]>([]);

  const setSession = useCallback((data: GuestSessionData) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    setSessionState(data);
  }, []);

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY);
    setSessionState(null);
    setCart([]);
  }, []);

  const guestSupabase = useMemo(
    () => (session?.jwt ? createGuestSupabaseClient(session.jwt) : null),
    [session?.jwt]
  );

  const addToCart = useCallback((foodItem: FoodItem, delta = 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.foodItem.id === foodItem.id);
      if (idx === -1) {
        return delta > 0 ? [...prev, { foodItem, quantity: delta }] : prev;
      }
      const nextQty = prev[idx].quantity + delta;
      if (nextQty <= 0) {
        return prev.filter((c) => c.foodItem.id !== foodItem.id);
      }
      return prev.map((c, i) => (i === idx ? { ...c, quantity: Math.min(nextQty, 25) } : c));
    });
  }, []);

  const setCartQuantity = useCallback((foodItemId: string, quantity: number) => {
    setCart((prev) =>
      quantity <= 0
        ? prev.filter((c) => c.foodItem.id !== foodItemId)
        : prev.map((c) =>
            c.foodItem.id === foodItemId ? { ...c, quantity: Math.min(quantity, 25) } : c
          )
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = useMemo(() => cart.reduce((acc, c) => acc + c.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((acc, c) => acc + Number(c.foodItem.price) * c.quantity, 0),
    [cart]
  );

  return (
    <GuestContext.Provider
      value={{
        session,
        guestSupabase,
        setSession,
        clearSession,
        cart,
        addToCart,
        setCartQuantity,
        clearCart,
        cartCount,
        cartSubtotal,
      }}
    >
      {children}
    </GuestContext.Provider>
  );
}

export function useGuestSession() {
  const ctx = useContext(GuestContext);
  if (!ctx) throw new Error('useGuestSession must be used within GuestSessionProvider');
  return ctx;
}
