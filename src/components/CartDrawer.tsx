import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, Truck, X } from 'lucide-react';
import { Link } from 'react-router';
import { formatInr } from '@shared/constants/store';
import { useStore } from '@/context/StoreContext';

export function CartDrawer() {
  const { cart, isCartOpen, setIsCartOpen, updateCartQty, removeCartItem } = useStore();
  const freeProgress = Math.min(
    100,
    Math.round(
      (cart.subtotalInr / Math.max(1, cart.freeShippingThresholdInr)) * 100,
    ),
  );

  return (
    <AnimatePresence>
      {isCartOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsCartOpen(false)}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            aria-label="Shopping Cart Drawer"
            className="fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-md flex-col border-l border-purple-500/30 bg-[#070912]/95 shadow-[-20px_0_60px_rgba(147,51,234,0.25)] backdrop-blur-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-600/20 text-cyan-300 ring-1 ring-purple-500/40">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-white">
                    Dark Neon Bag
                  </h2>
                  <p className="text-xs text-slate-400">
                    {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'} reserved
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                aria-label="Close cart drawer"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Free Shipping Progress */}
            <div className="border-b border-slate-800/70 bg-slate-950/60 px-5 py-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Truck className="h-3.5 w-3.5 text-cyan-400" />
                  {cart.amountToFreeShippingInr === 0 ? (
                    <span className="font-semibold text-cyan-300">
                      Unlocked Free Pan-India Express Shipping
                    </span>
                  ) : (
                    <span>
                      Add{' '}
                      <strong className="font-mono-tech text-cyan-300">
                        {formatInr(cart.amountToFreeShippingInr)}
                      </strong>{' '}
                      for Free Shipping
                    </span>
                  )}
                </span>
                <span className="font-mono-tech text-[11px] text-slate-400">{freeProgress}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${freeProgress}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-purple-500 via-blue-500 to-cyan-400"
                />
              </div>
            </div>

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {cart.items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-purple-500/30 bg-purple-950/30 text-purple-300">
                    <ShoppingBag className="h-8 w-8" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    Your bag is empty
                  </h3>
                  <p className="mt-1 max-w-xs text-sm text-slate-400">
                    Explore flagship drones, 8K cameras, RC hypercars, and pro creator gear.
                  </p>
                  <Link
                    to="/catalog"
                    onClick={() => setIsCartOpen(false)}
                    className="neon-cta-primary mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
                  >
                    Browse Catalog <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <ul className="space-y-3">
                  {cart.items.map((item) => (
                    <motion.li
                      layout
                      key={item.id}
                      className="flex gap-3.5 rounded-2xl border border-slate-800/90 bg-slate-900/55 p-3"
                    >
                      <Link
                        to={`/product/${item.slug}`}
                        onClick={() => setIsCartOpen(false)}
                        className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white p-1.5"
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-contain"
                        />
                      </Link>
                      <div className="flex flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/product/${item.slug}`}
                              onClick={() => setIsCartOpen(false)}
                              className="line-clamp-1 font-display text-sm font-semibold text-white hover:text-cyan-300"
                            >
                              {item.name}
                            </Link>
                            <button
                              type="button"
                              onClick={() => removeCartItem(item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="text-slate-500 transition hover:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          {item.variantName && (
                            <p className="text-[11px] text-slate-400">{item.variantName}</p>
                          )}
                          {item.wholesaleApplied && (
                            <span className="mt-1 inline-block rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                              Wholesale Rate Active
                            </span>
                          )}
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-lg border border-slate-700/80 bg-slate-950/80">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, item.quantity - 1)}
                              aria-label="Decrease quantity"
                              className="p-1.5 text-slate-300 hover:text-white"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="min-w-[26px] text-center font-mono-tech text-xs font-semibold text-white">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, item.quantity + 1)}
                              disabled={item.quantity >= item.availableStock}
                              aria-label="Increase quantity"
                              className="p-1.5 text-slate-300 hover:text-white disabled:opacity-35"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="font-mono-tech text-sm font-bold text-white">
                            {formatInr(item.lineTotalInr)}
                          </span>
                        </div>
                      </div>
                    </motion.li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer */}
            {cart.items.length > 0 && (
              <div className="border-t border-slate-800/80 bg-[#05070e] p-5">
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-slate-400">
                    <span>Subtotal</span>
                    <span className="font-mono-tech text-slate-200">
                      {formatInr(cart.subtotalInr)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Estimated Shipping</span>
                    <span className="font-mono-tech text-cyan-300">
                      {cart.shippingInr === 0 ? 'FREE' : formatInr(cart.shippingInr)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-800 pt-2 text-base font-bold text-white">
                    <span>Total (incl. GST)</span>
                    <span className="font-mono-tech text-cyan-300">
                      {formatInr(cart.totalInr)}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2 rounded-xl border border-purple-500/20 bg-purple-950/20 px-3 py-2 text-[11px] text-slate-300">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400" />
                  <span>
                    Deferred Checkout: No online payment credentials required today.
                  </span>
                </div>

                <Link
                  to="/checkout"
                  onClick={() => setIsCartOpen(false)}
                  className="neon-cta-primary mt-4 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white"
                >
                  Proceed to Checkout <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
