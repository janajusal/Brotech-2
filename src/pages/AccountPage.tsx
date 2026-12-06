import { useEffect, useState } from 'react';
import {
  Heart,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  User,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { formatInr } from '@shared/constants/store';
import { apiRequest, type OrderDto } from '@/lib/api';
import { useStore } from '@/context/StoreContext';

interface SavedAddress {
  id: number;
  label: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

interface WishlistItem {
  wishlistId: number;
  productId: number;
  slug: string;
  name: string;
  subtitle: string;
  priceInr: number;
  compareAtPriceInr: number | null;
  primaryImage: string;
}

export function AccountPage() {
  const [params, setParams] = useSearchParams();
  const activeTab = params.get('tab') || 'orders';
  const { user, setAuthModalMode, logout, addToCart, toggleWishlist, pushToast, refreshAuth } =
    useStore();

  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);

  // Profile fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [preferredMode, setPreferredMode] = useState<'retail' | 'wholesale'>('retail');
  const [companyName, setCompanyName] = useState('');
  const [gstin, setGstin] = useState('');

  // New Address
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('Odisha');
  const [addrPin, setAddrPin] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setPhone(user.phone || '');
    setPreferredMode(user.preferredMode);

    apiRequest<{ profile: { companyName?: string; gstin?: string } | null }>('/account/profile')
      .then((res) => {
        setCompanyName(res.profile?.companyName || '');
        setGstin(res.profile?.gstin || '');
      })
      .catch(() => {});

    apiRequest<{ orders: OrderDto[] }>('/account/orders')
      .then((res) => setOrders(res.orders || []))
      .catch(() => {});

    apiRequest<{ addresses: SavedAddress[] }>('/account/addresses')
      .then((res) => setAddresses(res.addresses || []))
      .catch(() => {});

    apiRequest<{ items: WishlistItem[] }>('/account/wishlist')
      .then((res) => setWishlist(res.items || []))
      .catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <main className="mx-auto flex min-h-[65vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-600/20 text-cyan-300 ring-1 ring-purple-500/40">
          <User className="h-7 w-7" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">Customer Account</h1>
        <p className="mt-2 text-xs text-slate-400">
          Sign in to access saved Odisha/India delivery addresses, wishlist items, and order history.
        </p>
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => setAuthModalMode('login')}
            className="neon-cta-primary rounded-xl px-6 py-2.5 text-xs font-bold text-white"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setAuthModalMode('register')}
            className="rounded-xl border border-slate-700 bg-slate-900 px-6 py-2.5 text-xs font-semibold text-white"
          >
            Register
          </button>
        </div>
      </main>
    );
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiRequest('/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, phone, preferredMode, companyName, gstin }),
      });
      await refreshAuth();
      pushToast({ type: 'success', title: 'Profile Updated' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Error',
      });
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest<{ address: SavedAddress }>('/account/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: addrLabel,
          fullName: user!.name,
          phone: user!.phone || '9999999999',
          line1: addrLine1,
          city: addrCity,
          state: addrState,
          postalCode: addrPin,
          country: 'India',
          isDefault: addresses.length === 0,
        }),
      });
      setAddresses((prev) => [res.address, ...prev]);
      setAddrLine1('');
      setAddrCity('');
      setAddrPin('');
      pushToast({ type: 'success', title: 'Address Saved' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Address error',
        description: err instanceof Error ? err.message : 'Invalid address',
      });
    }
  }

  async function handleDeleteAddress(id: number) {
    await apiRequest(`/account/addresses/${id}`, { method: 'DELETE' });
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  }

  async function handleCancelOrder(orderNumber: string) {
    try {
      const res = await apiRequest<{ order: OrderDto }>(`/account/orders/${orderNumber}/cancel`, {
        method: 'POST',
      });
      setOrders((prev) => prev.map((o) => (o.orderNumber === orderNumber ? res.order : o)));
      pushToast({ type: 'info', title: `Order ${orderNumber} Cancelled` });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Cannot cancel',
        description: err instanceof Error ? err.message : 'Error',
      });
    }
  }

  return (
    <main className="min-h-screen bg-[#04050a] px-4 pb-20 pt-10 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl glass-panel-neon p-6">
          <div>
            <span className="font-mono-tech text-xs uppercase tracking-widest text-cyan-300">
              {user.loyaltyTier} · {user.preferredMode} mode
            </span>
            <h1 className="mt-1 font-display text-2xl font-bold text-white">{user.name}</h1>
            <p className="text-xs text-slate-400">{user.email}</p>
          </div>
          <div className="flex items-center gap-3">
            {user.role === 'admin' && (
              <Link
                to="/admin"
                className="rounded-xl border border-purple-500/40 bg-purple-600/20 px-4 py-2 text-xs font-bold text-purple-200"
              >
                Open Admin Console
              </Link>
            )}
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-red-400 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {[
            { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
            { id: 'wishlist', label: `Wishlist (${wishlist.length})`, icon: Heart },
            { id: 'addresses', label: `Addresses (${addresses.length})`, icon: MapPin },
            { id: 'profile', label: 'Profile Settings', icon: User },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setParams({ tab: tab.id })}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white'
                  : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:text-white'
              }`}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>

        {/* Orders Tab */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="rounded-3xl glass-panel p-10 text-center text-xs text-slate-400">
                No orders yet. Browse the catalog to place your first reservation.
              </div>
            ) : (
              orders.map((ord) => (
                <div key={ord.id} className="rounded-3xl glass-panel p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <span className="font-mono-tech text-xs font-bold text-cyan-300">
                        {ord.orderNumber}
                      </span>
                      <span className="ml-3 text-xs text-slate-400">
                        {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="rounded-full border border-purple-500/40 bg-purple-600/20 px-3 py-1 font-mono-tech text-[11px] font-semibold uppercase text-purple-200">
                        {ord.status.replace(/_/g, ' ')}
                      </span>
                      <span className="font-mono-tech text-sm font-bold text-white">
                        {formatInr(ord.totalInr)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1.5 text-xs">
                    {ord.items.map((it) => (
                      <div key={it.id} className="flex justify-between text-slate-300">
                        <span>
                          {it.productName} × {it.quantity}
                        </span>
                        <span className="font-mono-tech">{formatInr(it.totalPriceInr)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-3 text-xs">
                    <Link
                      to={`/track-order?orderNumber=${ord.orderNumber}`}
                      className="font-semibold text-cyan-300 hover:underline"
                    >
                      Track Shipment →
                    </Link>
                    {(ord.status === 'pending_confirmation' || ord.status === 'confirmed') && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(ord.orderNumber)}
                        className="font-semibold text-red-400 hover:underline"
                      >
                        Cancel Order
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Wishlist Tab */}
        {activeTab === 'wishlist' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {wishlist.length === 0 ? (
              <div className="col-span-full rounded-3xl glass-panel p-10 text-center text-xs text-slate-400">
                Your wishlist is empty.
              </div>
            ) : (
              wishlist.map((item) => (
                <div key={item.wishlistId} className="rounded-2xl glass-panel p-4">
                  <Link to={`/product/${item.slug}`} className="block">
                    <div className="flex h-36 w-full items-center justify-center rounded-xl bg-white p-2">
                      <img
                        src={item.primaryImage}
                        alt={item.name}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <h3 className="mt-2 font-display text-sm font-bold text-white hover:text-cyan-300">
                      {item.name}
                    </h3>
                  </Link>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-mono-tech text-sm font-bold text-cyan-300">
                      {formatInr(item.priceInr)}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => addToCart(item.productId, null, 1)}
                        className="inline-flex items-center gap-1 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" /> Add
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleWishlist(item.productId);
                          setWishlist((w) => w.filter((x) => x.productId !== item.productId));
                        }}
                        aria-label="Remove from wishlist"
                        className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Addresses Tab */}
        {activeTab === 'addresses' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="flex items-start justify-between rounded-2xl glass-panel p-4 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">
                      {addr.label}{' '}
                      {addr.isDefault && (
                        <span className="ml-2 rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] text-cyan-300">
                          Default
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-slate-300">{addr.line1}</div>
                    <div className="text-slate-400">
                      {addr.city}, {addr.state} - {addr.postalCode}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAddress(addr.id)}
                    className="text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddAddress} className="space-y-3 rounded-3xl glass-panel p-5 lg:col-span-5">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-white">
                <Plus className="h-4 w-4 text-cyan-400" /> Add Address
              </h3>
              <input
                type="text"
                required
                value={addrLabel}
                onChange={(e) => setAddrLabel(e.target.value)}
                placeholder="Label (Home / Studio)"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                required
                value={addrLine1}
                onChange={(e) => setAddrLine1(e.target.value)}
                placeholder="Street address"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  placeholder="City"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  required
                  value={addrState}
                  onChange={(e) => setAddrState(e.target.value)}
                  placeholder="State"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
              <input
                type="text"
                required
                value={addrPin}
                onChange={(e) => setAddrPin(e.target.value)}
                placeholder="PIN Code"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="neon-cta-primary w-full rounded-xl py-2.5 text-xs font-bold text-white"
              >
                Save Address
              </button>
            </form>
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="max-w-xl space-y-4 rounded-3xl glass-panel p-6">
            <h2 className="font-display text-lg font-bold text-white">Profile & B2B Settings</h2>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Buying Mode</label>
                <select
                  value={preferredMode}
                  onChange={(e) => setPreferredMode(e.target.value as 'retail' | 'wholesale')}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                >
                  <option value="retail">Retail Buyer</option>
                  <option value="wholesale">Wholesale Partner</option>
                </select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Company / Studio</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">GSTIN (Optional)</label>
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono-tech text-sm uppercase text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="neon-cta-primary rounded-xl px-6 py-2.5 text-xs font-bold text-white"
            >
              Save Profile Changes
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
