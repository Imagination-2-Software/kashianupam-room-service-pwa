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
import type {
  FoodItem,
  GuestSessionContext as GuestSessionData,
  ServiceItem,
} from '@/shared/types/domain';

export interface CartItem {
  foodItem: FoodItem;
  quantity: number;
}

export interface SelectedServiceState {
  service: ServiceItem;
  quantity: number;
  details: Record<string, string>;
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
  selectedServices: Record<string, SelectedServiceState>;
  toggleServiceSelection: (service: ServiceItem) => void;
  updateServiceQty: (serviceId: string, delta: number) => void;
  updateServiceDetail: (serviceId: string, key: string, value: string) => void;
  clearSelectedServices: () => void;
  serviceSelectionCount: number;
}

const STORAGE_KEY = 'smartstay_guest_session_v1';
const SERVICES_STORAGE_KEY = 'smartstay_guest_selected_services_v1';
const CART_STORAGE_KEY = 'smartstay_guest_cart_v1';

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

function loadStoredSelectedServices(): Record<string, SelectedServiceState> {
  try {
    const raw = sessionStorage.getItem(SERVICES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, SelectedServiceState>) : {};
  } catch {
    return {};
  }
}

function loadStoredCart(): CartItem[] {
  try {
    const raw = sessionStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

export function GuestSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<GuestSessionData | null>(loadStoredSession);
  const [cart, setCart] = useState<CartItem[]>(loadStoredCart);
  const [selectedServices, setSelectedServices] = useState<Record<string, SelectedServiceState>>(
    loadStoredSelectedServices
  );

  const persistCart = useCallback((updater: (prev: CartItem[]) => CartItem[]) => {
    setCart((prev) => {
      const next = updater(prev);
      try {
        sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const persistSelectedServices = useCallback(
    (
      updater: (
        prev: Record<string, SelectedServiceState>
      ) => Record<string, SelectedServiceState>
    ) => {
      setSelectedServices((prev) => {
        const next = updater(prev);
        try {
          sessionStorage.setItem(SERVICES_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    []
  );

  const setSession = useCallback((data: GuestSessionData) => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    setSessionState(data);
  }, []);

  const clearSession = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem(SERVICES_STORAGE_KEY);
    sessionStorage.removeItem(CART_STORAGE_KEY);
    setSessionState(null);
    setCart([]);
    setSelectedServices({});
  }, []);

  const guestSupabase = useMemo(
    () => (session?.jwt ? createGuestSupabaseClient(session.jwt) : null),
    [session?.jwt]
  );

  const addToCart = useCallback(
    (foodItem: FoodItem, delta = 1) => {
      persistCart((prev) => {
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
    },
    [persistCart]
  );

  const setCartQuantity = useCallback(
    (foodItemId: string, quantity: number) => {
      persistCart((prev) =>
        quantity <= 0
          ? prev.filter((c) => c.foodItem.id !== foodItemId)
          : prev.map((c) =>
              c.foodItem.id === foodItemId ? { ...c, quantity: Math.min(quantity, 25) } : c
            )
      );
    },
    [persistCart]
  );

  const clearCart = useCallback(() => persistCart(() => []), [persistCart]);

  const toggleServiceSelection = useCallback(
    (service: ServiceItem) => {
      persistSelectedServices((prev) => {
        if (prev[service.id]) {
          const copy = { ...prev };
          delete copy[service.id];
          return copy;
        }
        return {
          ...prev,
          [service.id]: { service, quantity: 1, details: {} },
        };
      });
    },
    [persistSelectedServices]
  );

  const updateServiceQty = useCallback(
    (serviceId: string, delta: number) => {
      persistSelectedServices((prev) => {
        const curr = prev[serviceId];
        if (!curr) return prev;
        const nextQty = curr.quantity + delta;
        if (nextQty <= 0) {
          const copy = { ...prev };
          delete copy[serviceId];
          return copy;
        }
        return { ...prev, [serviceId]: { ...curr, quantity: Math.min(nextQty, 25) } };
      });
    },
    [persistSelectedServices]
  );

  const updateServiceDetail = useCallback(
    (serviceId: string, key: string, value: string) => {
      persistSelectedServices((prev) => {
        const curr = prev[serviceId];
        if (!curr) return prev;
        return {
          ...prev,
          [serviceId]: { ...curr, details: { ...curr.details, [key]: value } },
        };
      });
    },
    [persistSelectedServices]
  );

  const clearSelectedServices = useCallback(() => {
    persistSelectedServices(() => ({}));
  }, [persistSelectedServices]);

  const serviceSelectionCount = useMemo(
    () => Object.keys(selectedServices).length,
    [selectedServices]
  );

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
        selectedServices,
        toggleServiceSelection,
        updateServiceQty,
        updateServiceDetail,
        clearSelectedServices,
        serviceSelectionCount,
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
