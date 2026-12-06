import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Filter,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { formatInr } from '@shared/constants/store';
import { apiRequest, type BrandDto, type CategoryDto, type ProductCardDto } from '@/lib/api';
import { useStore } from '@/context/StoreContext';
import { ProductCard } from '@/components/ProductCard';

interface CatalogResponse {
  items: ProductCardDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  facets: {
    categories: CategoryDto[];
    brands: BrandDto[];
    maxPrice: number;
  };
}

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { compareSlugs, clearCompare, recentlyViewedSlugs } = useStore();

  const [data, setData] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileFilters, setMobileFilters] = useState(false);
  const [recentProducts, setRecentProducts] = useState<ProductCardDto[]>([]);

  const q = searchParams.get('q') || '';
  const category = searchParams.get('category') || 'all';
  const brand = searchParams.get('brand') || 'all';
  const offer = searchParams.get('offer') || '';
  const sort = searchParams.get('sort') || 'featured';
  const inStock = searchParams.get('inStock') === 'true';
  const maxPrice = Number(searchParams.get('maxPrice') || 0);
  const page = Number(searchParams.get('page') || 1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category !== 'all') params.set('category', category);
    if (brand !== 'all') params.set('brand', brand);
    if (offer) params.set('offer', offer);
    if (sort) params.set('sort', sort);
    if (inStock) params.set('inStock', 'true');
    if (maxPrice > 0) params.set('maxPrice', String(maxPrice));
    params.set('page', String(page));
    params.set('limit', '12');

    apiRequest<CatalogResponse>(`/catalog/products?${params.toString()}`)
      .then((res) => {
        if (active) setData(res);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, category, brand, offer, sort, inStock, maxPrice, page]);

  useEffect(() => {
    if (recentlyViewedSlugs.length === 0) {
      setRecentProducts([]);
      return;
    }
    apiRequest<{ items: ProductCardDto[] }>('/catalog/compare', {
      method: 'POST',
      body: JSON.stringify({ slugs: recentlyViewedSlugs.slice(0, 4) }),
    })
      .then((res) => setRecentProducts(res.items || []))
      .catch(() => setRecentProducts([]));
  }, [recentlyViewedSlugs]);

  function updateParam(key: string, value: string | null) {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  }

  function resetAll() {
    setSearchParams({});
  }

  const sliderMax = data?.facets.maxPrice || 140000;

  return (
    <main className="min-h-screen bg-[#04050a] pb-24 pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Header Bar */}
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-800/80 pb-6 md:flex-row md:items-end">
          <div>
            <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-cyan-300">
              BRO TECH Inventory Matrix
            </span>
            <h1 className="mt-1 font-display text-3xl font-bold text-white">
              {category !== 'all'
                ? data?.facets.categories.find((c) => c.slug === category)?.name || 'Catalog'
                : q
                  ? `Search: "${q}"`
                  : 'All Flagship Hardware'}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {data ? `${data.total} genuine product(s) matching criteria` : 'Loading catalog...'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileFilters((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-white lg:hidden"
            >
              <Filter className="h-3.5 w-3.5 text-cyan-300" />
              Filters
            </button>

            <div className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-purple-300" />
              <select
                value={sort}
                onChange={(e) => updateParam('sort', e.target.value)}
                aria-label="Sort products"
                className="bg-transparent text-xs font-medium text-white focus:outline-none"
              >
                <option value="featured" className="bg-[#070912]">
                  Sort: Featured
                </option>
                <option value="bestseller" className="bg-[#070912]">
                  Bestsellers
                </option>
                <option value="newest" className="bg-[#070912]">
                  New Arrivals
                </option>
                <option value="price_asc" className="bg-[#070912]">
                  Price: Low to High
                </option>
                <option value="price_desc" className="bg-[#070912]">
                  Price: High to Low
                </option>
                <option value="rating" className="bg-[#070912]">
                  Top Rated
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Quick Pills */}
        <div className="mb-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => updateParam('category', 'all')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              category === 'all'
                ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white'
                : 'border border-slate-800 bg-slate-900/60 text-slate-300 hover:border-purple-400/50'
            }`}
          >
            All Categories
          </button>
          {(data?.facets.categories || []).map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateParam('category', cat.slug)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                category === cat.slug
                  ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white'
                  : 'border border-slate-800 bg-slate-900/60 text-slate-300 hover:border-cyan-400/50 hover:text-white'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Sidebar Filters */}
          <aside
            className={`space-y-5 rounded-3xl glass-panel p-5 lg:col-span-3 lg:block ${
              mobileFilters ? 'block' : 'hidden'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-white">
                Refine Hardware
              </h2>
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:underline"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>

            {/* Brand Filter */}
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Brand
              </h3>
              <div className="space-y-1.5 text-xs">
                <label className="flex cursor-pointer items-center gap-2 text-slate-300">
                  <input
                    type="radio"
                    name="brand"
                    checked={brand === 'all'}
                    onChange={() => updateParam('brand', 'all')}
                    className="accent-purple-500"
                  />
                  All Brands
                </label>
                {(data?.facets.brands || []).map((b) => (
                  <label
                    key={b.id}
                    className="flex cursor-pointer items-center gap-2 text-slate-300 hover:text-white"
                  >
                    <input
                      type="radio"
                      name="brand"
                      checked={brand === b.slug}
                      onChange={() => updateParam('brand', b.slug)}
                      className="accent-cyan-400"
                    />
                    {b.name}
                  </label>
                ))}
              </div>
            </div>

            {/* Price Ceiling */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wider text-slate-400">
                  Max Budget
                </span>
                <span className="font-mono-tech font-bold text-cyan-300">
                  {maxPrice > 0 ? formatInr(maxPrice) : 'No Limit'}
                </span>
              </div>
              <input
                type="range"
                min={2000}
                max={sliderMax}
                step={1000}
                value={maxPrice > 0 ? maxPrice : sliderMax}
                onChange={(e) => updateParam('maxPrice', e.target.value)}
                aria-label="Maximum price filter"
                className="w-full accent-purple-500"
              />
            </div>

            {/* Offer & Availability */}
            <div className="space-y-2.5 border-t border-slate-800 pt-4 text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => updateParam('inStock', e.target.checked ? 'true' : null)}
                  className="accent-cyan-400"
                />
                In Stock Only
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={offer === 'limited'}
                  onChange={(e) => updateParam('offer', e.target.checked ? 'limited' : null)}
                  className="accent-red-500"
                />
                Limited-Time Flash Deals
              </label>
            </div>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9">
            {loading ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="h-96 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50"
                  />
                ))}
              </div>
            ) : !data || data.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl glass-panel py-16 text-center">
                <Sparkles className="mb-3 h-10 w-10 text-purple-400" />
                <h2 className="font-display text-xl font-bold text-white">
                  No hardware matched your filters
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Try clearing search keywords or expanding your budget ceiling.
                </p>
                <button
                  type="button"
                  onClick={resetAll}
                  className="neon-cta-primary mt-5 rounded-xl px-5 py-2.5 text-xs font-bold text-white"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <>
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {data.items.map((prod, idx) => (
                    <ProductCard key={prod.id} product={prod} index={idx} />
                  ))}
                </div>

                {data.totalPages > 1 && (
                  <div className="mt-8 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={data.page <= 1}
                      onClick={() => updateParam('page', String(data.page - 1))}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white disabled:opacity-40"
                    >
                      <ChevronLeft className="h-4 w-4" /> Prev
                    </button>
                    <span className="font-mono-tech text-xs text-slate-300">
                      Page {data.page} of {data.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={data.page >= data.totalPages}
                      onClick={() => updateParam('page', String(data.page + 1))}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white disabled:opacity-40"
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Recently Viewed Products */}
        {recentProducts.length > 0 && (
          <section className="mt-16 border-t border-slate-800/80 pt-10">
            <h2 className="mb-5 font-display text-xl font-bold text-white">
              Recently Viewed Hardware
            </h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {recentProducts.map((prod, idx) => (
                <ProductCard key={prod.id} product={prod} index={idx} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Floating Comparison Tray */}
      {compareSlugs.length > 0 && (
        <motion.div
          initial={{ y: 80 }}
          animate={{ y: 0 }}
          className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-2xl glass-panel-neon px-5 py-3"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Scale className="h-4 w-4 text-cyan-300" />
            <span>{compareSlugs.length} / 4 models staged for compare</span>
          </div>
          <Link
            to="/compare"
            className="neon-cta-primary rounded-xl px-4 py-1.5 text-xs font-bold text-white"
          >
            Compare Specs
          </Link>
          <button
            type="button"
            onClick={clearCompare}
            className="text-xs text-slate-400 hover:text-white"
          >
            Clear
          </button>
        </motion.div>
      )}
    </main>
  );
}
