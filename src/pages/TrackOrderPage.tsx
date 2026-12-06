import { useEffect, useState } from 'react';
import { CheckCircle2, PackageSearch, Search, Truck } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { formatInr } from '@shared/constants/store';
import { apiRequest, type OrderDto } from '@/lib/api';

const ORDER_STEPS = [
  'pending_confirmation',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
];

export function TrackOrderPage() {
  const [params] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(params.get('orderNumber') || 'BT-2026-1089');
  const [contact, setContact] = useState(params.get('contact') || '2345');
  const [order, setOrder] = useState<OrderDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function lookupOrder(num = orderNumber, c = contact) {
    if (!num.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ order: OrderDto }>(
        `/checkout/track?orderNumber=${encodeURIComponent(num.trim())}&contact=${encodeURIComponent(c.trim())}`,
      );
      setOrder(res.order);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Unable to locate order');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (params.get('orderNumber')) {
      void lookupOrder(params.get('orderNumber') || '', params.get('contact') || '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const currentStepIdx = order ? ORDER_STEPS.indexOf(order.status) : -1;

  return (
    <main className="min-h-screen bg-[#04050a] px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 text-center">
          <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-cyan-300">
            Pan-India Logistics Telemetry
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">Track Your Order</h1>
          <p className="mt-1 text-xs text-slate-400">
            Enter your BRO TECH order reference and email or last 4 mobile digits (sample:{' '}
            <span className="font-mono-tech text-cyan-300">BT-2026-1089</span> /{' '}
            <span className="font-mono-tech text-cyan-300">2345</span>).
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void lookupOrder();
          }}
          className="grid gap-3 rounded-3xl glass-panel-neon p-5 sm:grid-cols-12"
        >
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="Order Number (BT-2026-...)"
            className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 font-mono-tech text-xs uppercase text-white sm:col-span-5"
          />
          <input
            type="text"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Email or Last 4 phone digits"
            className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-xs text-white sm:col-span-4"
          />
          <button
            type="submit"
            disabled={loading}
            className="neon-cta-primary inline-flex items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold text-white sm:col-span-3"
          >
            <Search className="h-4 w-4" /> {loading ? 'Checking...' : 'Track'}
          </button>
        </form>

        {error && (
          <div className="mt-5 rounded-2xl border border-red-500/40 bg-red-950/35 p-4 text-center text-xs text-red-200">
            {error}
          </div>
        )}

        {order && (
          <div className="mt-8 space-y-6 rounded-3xl glass-panel p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="font-mono-tech text-xs text-cyan-300">{order.orderNumber}</div>
                <div className="font-display text-xl font-bold text-white">
                  {order.carrier || 'BRO TECH Express'} · {order.trackingNumber}
                </div>
              </div>
              <span className="rounded-full border border-purple-500/40 bg-purple-600/20 px-4 py-1.5 font-mono-tech text-xs font-bold uppercase text-purple-200">
                {order.status.replace(/_/g, ' ')}
              </span>
            </div>

            {order.status === 'cancelled' ? (
              <div className="rounded-2xl border border-red-500/40 bg-red-950/30 p-4 text-xs text-red-200">
                This order has been cancelled and reserved inventory was released.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                {ORDER_STEPS.map((step, idx) => {
                  const done = idx <= currentStepIdx;
                  return (
                    <div
                      key={step}
                      className={`rounded-xl border p-2.5 text-center text-[11px] ${
                        done
                          ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-slate-950/60 text-slate-500'
                      }`}
                    >
                      <CheckCircle2
                        className={`mx-auto mb-1 h-4 w-4 ${done ? 'text-cyan-300' : 'text-slate-600'}`}
                      />
                      <span className="capitalize">{step.replace(/_/g, ' ')}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-2 border-t border-slate-800 pt-4">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="h-4 w-4 text-cyan-400" />
                  Delivering to {order.shippingAddress.city}, {order.shippingAddress.state}
                </span>
                <span className="font-mono-tech font-bold text-white">
                  Total: {formatInr(order.totalInr)}
                </span>
              </div>
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex justify-between rounded-xl bg-slate-950/60 px-3.5 py-2 text-xs"
                >
                  <span className="text-slate-200">
                    {item.productName} × {item.quantity}
                  </span>
                  <span className="font-mono-tech text-slate-300">
                    {formatInr(item.totalPriceInr)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!order && !error && (
          <div className="mt-10 flex flex-col items-center text-center text-xs text-slate-500">
            <PackageSearch className="mb-2 h-8 w-8 text-slate-600" />
            Live tracking backed by Cloudflare Pages & Neon PostgreSQL
          </div>
        )}
      </div>
    </main>
  );
}
