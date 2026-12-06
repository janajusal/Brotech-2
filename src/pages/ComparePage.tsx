import { useEffect, useState } from 'react';
import { ArrowRight, Scale, ShoppingBag, Star, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { formatInr } from '@shared/constants/store';
import { apiRequest, type ProductCardDto } from '@/lib/api';
import { useStore } from '@/context/StoreContext';

interface CompareItem extends ProductCardDto {
  highlights: string[];
  specs: Array<{ group: string; label: string; value: string }>;
}

export function ComparePage() {
  const { compareSlugs, toggleCompare, clearCompare, addToCart } = useStore();
  const [items, setItems] = useState<CompareItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (compareSlugs.length === 0) {
      setItems([]);
      return;
    }
    setLoading(true);
    apiRequest<{ items: CompareItem[] }>('/catalog/compare', {
      method: 'POST',
      body: JSON.stringify({ slugs: compareSlugs }),
    })
      .then((res) => setItems(res.items || []))
      .finally(() => setLoading(false));
  }, [compareSlugs]);

  const allSpecLabels = Array.from(
    new Set(items.flatMap((it) => it.specs.map((s) => s.label))),
  );

  return (
    <main className="min-h-screen bg-[#04050a] pb-20 pt-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <span className="font-mono-tech text-xs uppercase tracking-widest text-cyan-300">
              Side-by-Side Spec Telemetry
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold text-white">
              Hardware Spec Comparator
            </h1>
          </div>
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearCompare}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Clear Comparison
            </button>
          )}
        </div>

        {loading ? (
          <div className="h-80 animate-pulse rounded-3xl bg-slate-900/50" />
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl glass-panel py-16 text-center">
            <Scale className="mb-3 h-10 w-10 text-cyan-400" />
            <h2 className="font-display text-xl font-bold text-white">
              No products staged for comparison
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Tap the scale icon on any product card to compare up to 4 models side by side.
            </p>
            <Link
              to="/catalog"
              className="neon-cta-primary mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white"
            >
              Browse Hardware <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-3xl glass-panel-neon p-4 sm:p-6">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="w-44 py-4 pr-4 font-mono-tech uppercase tracking-wider text-slate-400">
                    Specification
                  </th>
                  {items.map((item) => (
                    <th key={item.id} className="min-w-[200px] px-3 pb-4 align-top">
                      <div className="relative rounded-2xl border border-slate-800 bg-[#05070e] p-3">
                        <button
                          type="button"
                          onClick={() => toggleCompare(item.slug)}
                          aria-label={`Remove ${item.name}`}
                          className="absolute right-2 top-2 text-slate-500 hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-xl bg-white p-2">
                          <img
                            src={item.primaryImage}
                            alt={item.name}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <Link
                          to={`/product/${item.slug}`}
                          className="mt-2 block font-display text-sm font-bold text-white hover:text-cyan-300"
                        >
                          {item.name}
                        </Link>
                        <div className="mt-1 font-mono-tech text-base font-bold text-cyan-300">
                          {formatInr(item.priceInr)}
                        </div>
                        <button
                          type="button"
                          onClick={() => addToCart(item.id, item.defaultVariantId, 1)}
                          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-purple-600/80 py-2 text-xs font-semibold text-white hover:bg-purple-500"
                        >
                          <ShoppingBag className="h-3.5 w-3.5" /> Add to Bag
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                <tr>
                  <td className="py-3 pr-4 font-semibold text-slate-400">Brand / Category</td>
                  {items.map((item) => (
                    <td key={item.id} className="px-3 py-3 text-slate-200">
                      {item.brand.name} · {item.category.name}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-slate-400">Rating</td>
                  {items.map((item) => (
                    <td key={item.id} className="px-3 py-3 text-amber-400">
                      <span className="inline-flex items-center gap-1">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {item.ratingAvg.toFixed(1)} ({item.reviewCount})
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-slate-400">Stock Availability</td>
                  {items.map((item) => (
                    <td key={item.id} className="px-3 py-3 font-medium text-emerald-300">
                      {item.stockAvailable > 0 ? `${item.stockAvailable} in stock` : 'Out of stock'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-slate-400">Wholesale Tier</td>
                  {items.map((item) => (
                    <td key={item.id} className="px-3 py-3 font-mono-tech text-purple-200">
                      {item.wholesalePriceInr
                        ? `${formatInr(item.wholesalePriceInr)} (${item.wholesaleMinQty}+ units)`
                        : 'Retail Only'}
                    </td>
                  ))}
                </tr>
                {allSpecLabels.map((label) => (
                  <tr key={label}>
                    <td className="py-3 pr-4 font-semibold text-slate-400">{label}</td>
                    {items.map((item) => {
                      const found = item.specs.find((s) => s.label === label);
                      return (
                        <td key={item.id} className="px-3 py-3 text-slate-200">
                          {found?.value || '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
