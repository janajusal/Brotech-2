import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  apiRequest,
  type AuthUserDto,
  type CartTotalsDto,
} from '@/lib/api';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface StoreContextValue {
  user: AuthUserDto | null;
  authLoading: boolean;
  wishlistProductIds: number[];
  cart: CartTotalsDto;
  cartLoading: boolean;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  authModalMode: 'login' | 'register' | null;
  setAuthModalMode: (mode: 'login' | 'register' | null) => void;
  compareSlugs: string[];
  toggleCompare: (slug: string) => void;
  clearCompare: () => void;
  recentlyViewedSlugs: string[];
  recordProductView: (slug: string) => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  refreshAuth: () => Promise<void>;
  refreshCart: (couponCode?: string) => Promise<void>;
  addToCart: (productId: number, variantId?: number | null, quantity?: number) => Promise<boolean>;
  updateCartQty: (itemId: number, quantity: number) => Promise<void>;
  removeCartItem: (itemId: number) => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;
  logout: () => Promise<void>;
}

const emptyCart: CartTotalsDto = {
  items: [],
  itemCount: 0,
  subtotalInr: 0,
  discountInr: 0,
  shippingInr: 0,
  freeShippingThresholdInr: 1999,
  amountToFreeShippingInr: 1999,
  taxInr: 0,
  totalInr: 0,
  appliedCoupon: null,
  couponError: null,
};

const COMPARE_KEY = 'brotech_compare_slugs';
const RECENT_KEY = 'brotech_recent_slugs';

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserDto | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [wishlistProductIds, setWishlistProductIds] = useState<number[]>([]);
  const [cart, setCart] = useState<CartTotalsDto>(emptyCart);
  const [cartLoading, setCartLoading] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [compareSlugs, setCompareSlugs] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(COMPARE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [recentlyViewedSlugs, setRecentlyViewedSlugs] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(RECENT_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => dismissToast(id), 4200);
    },
    [dismissToast],
  );

  const refreshAuth = useCallback(async () => {
    try {
      const res = await apiRequest<{
        user: AuthUserDto | null;
        wishlistProductIds: number[];
      }>('/auth/me');
      setUser(res.user);
      setWishlistProductIds(res.wishlistProductIds || []);
    } catch {
      setUser(null);
      setWishlistProductIds([]);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const refreshCart = useCallback(async (couponCode?: string) => {
    setCartLoading(true);
    try {
      const q = couponCode ? `?coupon=${encodeURIComponent(couponCode)}` : '';
      const data = await apiRequest<CartTotalsDto>(`/cart${q}`);
      setCart(data);
    } catch {
      // Keep previous cart cleanly if API offline
    } finally {
      setCartLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
    void refreshCart();
  }, [refreshAuth, refreshCart]);

  const addToCart = useCallback(
    async (productId: number, variantId: number | null = null, quantity = 1) => {
      try {
        const updated = await apiRequest<CartTotalsDto>('/cart/items', {
          method: 'POST',
          body: JSON.stringify({ productId, variantId, quantity }),
        });
        setCart(updated);
        setIsCartOpen(true);
        pushToast({
          type: 'success',
          title: 'Added to Dark Neon Cart',
          description: `${updated.itemCount} item(s) reserved in your bag.`,
        });
        return true;
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Could not add item',
          description: err instanceof Error ? err.message : 'Stock check failed',
        });
        return false;
      }
    },
    [pushToast],
  );

  const updateCartQty = useCallback(
    async (itemId: number, quantity: number) => {
      try {
        const updated = await apiRequest<CartTotalsDto>(`/cart/items/${itemId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity }),
        });
        setCart(updated);
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Quantity update failed',
          description: err instanceof Error ? err.message : 'Try again',
        });
      }
    },
    [pushToast],
  );

  const removeCartItem = useCallback(
    async (itemId: number) => {
      try {
        const updated = await apiRequest<CartTotalsDto>(`/cart/items/${itemId}`, {
          method: 'DELETE',
        });
        setCart(updated);
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Failed to remove item',
          description: err instanceof Error ? err.message : 'Try again',
        });
      }
    },
    [pushToast],
  );

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!user) {
        pushToast({
          type: 'info',
          title: 'Sign in for Wishlist Sync',
          description: 'Create or access your BRO TECH account to save favorites.',
        });
        setAuthModalMode('login');
        return;
      }
      try {
        const res = await apiRequest<{
          wishlisted: boolean;
          wishlistProductIds: number[];
        }>('/account/wishlist/toggle', {
          method: 'POST',
          body: JSON.stringify({ productId }),
        });
        setWishlistProductIds(res.wishlistProductIds);
        pushToast({
          type: 'success',
          title: res.wishlisted ? 'Saved to Wishlist' : 'Removed from Wishlist',
        });
      } catch (err) {
        pushToast({
          type: 'error',
          title: 'Wishlist error',
          description: err instanceof Error ? err.message : 'Try again',
        });
      }
    },
    [user, pushToast],
  );

  const toggleCompare = useCallback(
    (slug: string) => {
      setCompareSlugs((prev) => {
        let next: string[];
        if (prev.includes(slug)) {
          next = prev.filter((s) => s !== slug);
        } else if (prev.length >= 4) {
          pushToast({
            type: 'info',
            title: 'Comparison Limit (4)',
            description: 'Compare up to 4 flagship models at a time.',
          });
          return prev;
        } else {
          next = [...prev, slug];
          pushToast({
            type: 'info',
            title: 'Added to Spec Compare',
            description: `${next.length} hardware unit(s) staged.`,
          });
        }
        try {
          localStorage.setItem(COMPARE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [pushToast],
  );

  const clearCompare = useCallback(() => {
    setCompareSlugs([]);
    try {
      localStorage.removeItem(COMPARE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const recordProductView = useCallback((slug: string) => {
    setRecentlyViewedSlugs((prev) => {
      const next = [slug, ...prev.filter((s) => s !== slug)].slice(0, 8);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const logout = useCallback(async () => {
    await apiRequest('/auth/logout', { method: 'POST' });
    setUser(null);
    setWishlistProductIds([]);
    await refreshCart();
    pushToast({ type: 'info', title: 'Signed out cleanly' });
  }, [refreshCart, pushToast]);

  return (
    <StoreContext.Provider
      value={{
        user,
        authLoading,
        wishlistProductIds,
        cart,
        cartLoading,
        isCartOpen,
        setIsCartOpen,
        authModalMode,
        setAuthModalMode,
        compareSlugs,
        toggleCompare,
        clearCompare,
        recentlyViewedSlugs,
        recordProductView,
        toasts,
        pushToast,
        dismissToast,
        refreshAuth,
        refreshCart,
        addToCart,
        updateCartQty,
        removeCartItem,
        toggleWishlist,
        logout,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
