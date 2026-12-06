import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  MapPin,
  ShieldCheck,
  Tag,
  Truck,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { formatInr } from '@shared/constants/store';
import { apiRequest, type CartTotalsDto, type OrderDto } from '@/lib/api';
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

export function CheckoutPage() {
  const navigate = useNavigate();
  const { user, cart, refreshCart, pushToast } = useStore();

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [couponInput, setCouponInput] = useState('');
  const [preview, setPreview] = useState<CartTotalsDto | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Odisha');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setEmail((prev) => prev || user.email);
      setCustomerPhone((prev) => prev || user.phone || '');
      apiRequest<{ addresses: SavedAddress[] }>('/account/addresses')
        .then((res) => {
          setSavedAddresses(res.addresses || []);
          const def = res.addresses?.find((a) => a.isDefault) || res.addresses?.[0];
          if (def) {
            setCustomerName(def.fullName);
            setCustomerPhone(def.phone);
            setLine1(def.line1);
            setLine2(def.line2 || '');
            setCity(def.city);
            setStateName(def.state);
            setPostalCode(def.postalCode);
          }
        })
        .catch(() => setSavedAddresses([]));
    }
  }, [user]);

  useEffect(() => {
    setPreview(cart);
  }, [cart]);

  async function applyCoupon(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest<CartTotalsDto>('/checkout/preview', {
        method: 'POST',
        body: JSON.stringify({ couponCode: couponInput.trim() }),
      });
      setPreview(res);
      if (res.couponError) {
        pushToast({ type: 'error', title: 'Coupon Notice', description: res.couponError });
      } else if (res.appliedCoupon) {
        pushToast({
          type: 'success',
          title: `Coupon ${res.appliedCoupon.code} Applied`,
          description: `Saved ${formatInr(res.discountInr)}`,
        });
      }
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Preview Failed',
        description: err instanceof Error ? err.message : 'Unable to apply coupon',
      });
    }
  }

  function fillAddress(addr: SavedAddress) {
    setCustomerName(addr.fullName);
    setCustomerPhone(addr.phone);
    setLine1(addr.line1);
    setLine2(addr.line2 || '');
    setCity(addr.city);
    setStateName(addr.state);
    setPostalCode(addr.postalCode);
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiRequest<{ order: OrderDto; paymentInstructions: string }>(
        '/checkout/orders',
        {
          method: 'POST',
          body: JSON.stringify({
            email,
            customerName,
            customerPhone,
            couponCode: preview?.appliedCoupon?.code || '',
            notes,
            saveAddress: Boolean(user && saveAddress),
            shippingAddress: {
              fullName: customerName,
              phone: customerPhone,
              line1,
              line2,
              city,
              state: stateName,
              postalCode,
              country: 'India',
            },
          }),
        },
      );
      await refreshCart();
      pushToast({
        type: 'success',
        title: 'Order Confirmed!',
        description: `Reference ${res.order.orderNumber} recorded.`,
      });
      navigate(`/order-confirmation/${res.order.orderNumber}`, {
        state: { order: res.order, paymentInstructions: res.paymentInstructions },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete order');
    } finally {
      setSubmitting(false);
    }
  }

  const activeTotals = preview || cart;

  if (activeTotals.items.length === 0) {
    return (
      <main className="mx-auto flex min-h-[65vh] max-w-xl flex-col items-center justify-center px-4 text-center">
        <h1 className="font-display text-2xl font-bold text-white">Your bag is empty</h1>
        <p className="mt-2 text-sm text-slate-400">
          Add flagship hardware to proceed to checkout.
        </p>
        <Link
          to="/catalog"
          className="neon-cta-primary mt-5 inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white"
        >
          Explore Catalog <ArrowRight className="h-4 w-4" />
        </Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#04050a] pb-20 pt-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-8 border-b border-slate-800 pb-6">
          <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-cyan-300">
            Secure Order Reservation
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">
            Dark Neon Elite Checkout
          </h1>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left: Delivery Form */}
          <form onSubmit={handlePlaceOrder} className="space-y-6 lg:col-span-7">
            {savedAddresses.length > 0 && (
              <div className="rounded-2xl glass-panel p-5">
                <h2 className="mb-3 flex items-center gap-2 font-display text-sm font-bold text-white">
                  <MapPin className="h-4 w-4 text-cyan-400" /> Quick Fill Saved Address
                </h2>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => fillAddress(addr)}
                      className="rounded-xl border border-slate-700/80 bg-slate-950/75 p-3 text-left text-xs transition hover:border-cyan-400"
                    >
                      <div className="font-bold text-white">{addr.label}</div>
                      <div className="mt-0.5 text-slate-300">
                        {addr.line1}, {addr.city} - {addr.postalCode}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-4 rounded-3xl glass-panel p-6">
              <h2 className="font-display text-lg font-bold text-white">
                Customer & Delivery Details
              </h2>

              {error && (
                <div className="rounded-xl border border-red-500/50 bg-red-950/40 px-4 py-3 text-xs text-red-200">
                  {error}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Full Name</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full recipient name"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Mobile Number</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="10-digit Indian mobile"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">PIN / Postal Code</label>
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="756032"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Street Address / Landmark
                </label>
                <input
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="House / Studio / Road / Near Landmark"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Apartment / Suite / Area (Optional)
                </label>
                <input
                  type="text"
                  value={line2}
                  onChange={(e) => setLine2(e.target.value)}
                  placeholder="Floor, Complex, Sector"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">City / District</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Balasore"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">State</label>
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="Odisha"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Delivery / Wholesale Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferred delivery window or GST billing notes..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              {user && (
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={saveAddress}
                    onChange={(e) => setSaveAddress(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  Save this address to my account book
                </label>
              )}
            </div>

            {/* Deferred Payment Notice (Zero card/banking fields) */}
            <div className="rounded-3xl border border-cyan-500/35 bg-gradient-to-br from-purple-950/35 to-cyan-950/25 p-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-300">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-sm font-bold text-white">
                      Order Confirmation Mode (Payment Integration Deferred)
                    </h3>
                    <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-mono-tech text-[10px] font-bold text-cyan-200">
                      NO CARD NEEDED
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    Online payment gateways are scheduled for a future phase. No card, UPI, or
                    banking details are requested here. Submitting creates an official inventory-reserved
                    order with our BRO TECH Jaleswar dispatch team.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="neon-cta-primary flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-sm font-bold text-white disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              {submitting
                ? 'Confirming Inventory & Creating Order...'
                : `Confirm Order (${formatInr(activeTotals.totalInr)})`}
            </button>
          </form>

          {/* Right: Order Summary + Coupon */}
          <aside className="space-y-5 lg:col-span-5">
            <div className="rounded-3xl glass-panel-neon p-6">
              <h2 className="mb-4 font-display text-lg font-bold text-white">
                Order Summary ({activeTotals.itemCount})
              </h2>

              <ul className="max-h-80 space-y-3 overflow-y-auto pr-1">
                {activeTotals.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="h-12 w-12 rounded-lg bg-white object-contain p-1"
                      />
                      <div>
                        <div className="text-xs font-semibold text-white">{item.name}</div>
                        <div className="text-[11px] text-slate-400">
                          Qty {item.quantity} × {formatInr(item.unitPriceInr)}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tech text-xs font-bold text-white">
                      {formatInr(item.lineTotalInr)}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Coupon Box */}
              <form onSubmit={applyCoupon} className="mt-5 border-t border-slate-800 pt-4">
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Tag className="h-3.5 w-3.5 text-purple-400" /> Promotional Coupon
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Try NEON15 or BROTECH500"
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono-tech text-xs uppercase text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl border border-purple-500/40 bg-purple-600/25 px-4 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-600/40"
                  >
                    Apply
                  </button>
                </div>
                {activeTotals.appliedCoupon && (
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {activeTotals.appliedCoupon.code} active (-
                      {formatInr(activeTotals.discountInr)})
                    </span>
                  </div>
                )}
              </form>

              {/* Price Breakdown */}
              <div className="mt-5 space-y-2 border-t border-slate-800 pt-4 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Merchandise Subtotal</span>
                  <span className="font-mono-tech text-slate-200">
                    {formatInr(activeTotals.subtotalInr)}
                  </span>
                </div>
                {activeTotals.discountInr > 0 && (
                  <div className="flex justify-between text-emerald-300">
                    <span>Promo Discount</span>
                    <span className="font-mono-tech">-{formatInr(activeTotals.discountInr)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Truck className="h-3.5 w-3.5 text-cyan-400" /> Pan-India Shipping
                  </span>
                  <span className="font-mono-tech text-cyan-300">
                    {activeTotals.shippingInr === 0 ? 'FREE' : formatInr(activeTotals.shippingInr)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Included 18% GST Component</span>
                  <span className="font-mono-tech">{formatInr(activeTotals.taxInr)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-800 pt-3 text-base font-bold text-white">
                  <span>Order Total</span>
                  <span className="font-orbit text-xl text-cyan-300">
                    {formatInr(activeTotals.totalInr)}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
