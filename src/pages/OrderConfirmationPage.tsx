import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, MapPin, PackageCheck, ShieldCheck } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router';
import { formatInr } from '@shared/constants/store';
import { apiRequest, type OrderDto } from '@/lib/api';

export function OrderConfirmationPage() {
  const { orderNumber } = useParams();
  const location = useLocation();
  const state = location.state as { order?: OrderDto; paymentInstructions?: string } | null;
  const [order, setOrder] = useState<OrderDto | null>(state?.order || null);

  useEffect(() => {
    if (!order && orderNumber) {
      apiRequest<{ order: OrderDto }>(`/account/orders/${orderNumber}`)
        .then((res) => setOrder(res.order))
        .catch(() => {});
    }
  }, [order, orderNumber]);

  return (
    <main className="min-h-screen bg-[#04050a] px-4 py-14 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-3xl glass-panel-neon p-6 sm:p-10"
        >
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300 ring-2 ring-emerald-400/50 shadow-[0_0_28px_rgba(16,185,129,0.4)]">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-cyan-300">
              Order Reserved in Neon PostgreSQL
            </span>
            <h1 className="mt-2 font-orbit text-2xl font-black text-white sm:text-3xl">
              Order {order?.orderNumber || orderNumber} Confirmed
            </h1>
            <p className="mt-2 max-w-lg text-xs leading-relaxed text-slate-300">
              {state?.paymentInstructions ||
                'Your order is confirmed in Deferred Offline mode (payment integration scheduled separately). Our Jaleswar hub will coordinate dispatch shortly.'}
            </p>
          </div>

          {order && (
            <div className="mt-8 space-y-6 border-t border-slate-800 pt-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/65 p-4 text-xs">
                  <div className="mb-2 flex items-center gap-1.5 font-semibold text-cyan-300">
                    <MapPin className="h-4 w-4" /> Shipping Destination
                  </div>
                  <div className="font-bold text-white">{order.shippingAddress.fullName}</div>
                  <div className="text-slate-300">{order.shippingAddress.line1}</div>
                  <div className="text-slate-300">
                    {order.shippingAddress.city}, {order.shippingAddress.state} -{' '}
                    {order.shippingAddress.postalCode}
                  </div>
                  <div className="mt-1 text-slate-400">Tel: {order.customerPhone}</div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-950/65 p-4 text-xs">
                  <div className="mb-2 flex items-center gap-1.5 font-semibold text-purple-300">
                    <ShieldCheck className="h-4 w-4" /> Payment & Fulfillment
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Order Status</span>
                    <span className="font-semibold uppercase text-emerald-300">{order.status}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Payment Mode</span>
                    <span className="font-mono-tech text-cyan-200">{order.paymentMode}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-400">Tracking Ref</span>
                    <span className="font-mono-tech text-white">{order.trackingNumber}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-800 pt-2 text-sm font-bold text-white">
                    <span>Order Total</span>
                    <span className="font-mono-tech text-cyan-300">
                      {formatInr(order.totalInr)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-sm font-bold text-white">Confirmed Items</h2>
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/55 px-4 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">{item.productName}</div>
                      <div className="text-slate-400">
                        SKU: {item.sku} · Qty: {item.quantity}
                      </div>
                    </div>
                    <span className="font-mono-tech font-bold text-white">
                      {formatInr(item.totalPriceInr)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to={`/track-order?orderNumber=${order?.orderNumber || orderNumber || ''}`}
              className="neon-cta-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-xs font-bold text-white"
            >
              <PackageCheck className="h-4 w-4" /> Track Shipment
            </Link>
            <Link
              to="/catalog"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-6 py-3 text-xs font-semibold text-white hover:border-cyan-400"
            >
              Continue Shopping <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </motion.div>
      </div>
    </main>
  );
}
