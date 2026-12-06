import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  Heart,
  Minus,
  Plus,
  Rotate3d,
  Scale,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Zap,
  ZoomIn,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router';
import { discountPercent, formatInr } from '@shared/constants/store';
import { apiRequest, type ProductCardDto, type ProductDetailDto } from '@/lib/api';
import { useStore } from '@/context/StoreContext';
import { ProductCard } from '@/components/ProductCard';

interface ProductResponse {
  product: ProductDetailDto;
  reviews: Array<{
    id: number;
    authorName: string;
    rating: number;
    title: string;
    comment: string;
    isVerifiedPurchase: boolean;
    createdAt: string;
  }>;
  related: ProductCardDto[];
}

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const {
    user,
    wishlistProductIds,
    toggleWishlist,
    addToCart,
    compareSlugs,
    toggleCompare,
    recordProductView,
    setAuthModalMode,
    pushToast,
  } = useStore();

  const [data, setData] = useState<ProductResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [qty, setQty] = useState(1);
  const [zoomed, setZoomed] = useState(false);
  const [tilt3d, setTilt3d] = useState({ x: 0, y: 0 });
  const [mode3d, setMode3d] = useState(true);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setActiveImageIdx(0);
    setQty(1);
    apiRequest<ProductResponse>(`/catalog/products/${slug}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        const defVar =
          res.product.variants.find((v) => v.isDefault) || res.product.variants[0];
        setSelectedVariantId(defVar?.id ?? null);
        recordProductView(res.product.slug);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, recordProductView]);

  if (loading) {
    return (
      <main className="mx-auto min-h-screen max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="aspect-square animate-pulse rounded-3xl bg-slate-900/60" />
          <div className="h-96 animate-pulse rounded-3xl bg-slate-900/60" />
        </div>
      </main>
    );
  }

  if (!data) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 text-center">
        <h1 className="font-display text-2xl font-bold text-white">Product Not Found</h1>
        <p className="mt-2 text-sm text-slate-400">
          This hardware SKU may have been archived or moved.
        </p>
        <Link to="/catalog" className="neon-cta-primary mt-5 rounded-xl px-5 py-2.5 text-sm font-bold text-white">
          Return to Catalog
        </Link>
      </main>
    );
  }

  const { product, reviews, related } = data;
  const activeVariant = product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const baseUnitPrice = product.priceInr + (activeVariant?.priceDeltaInr ?? 0);
  const wholesaleEligible =
    Boolean(product.wholesalePriceInr) && qty >= product.wholesaleMinQty;
  const unitPrice =
    wholesaleEligible && product.wholesalePriceInr
      ? product.wholesalePriceInr + (activeVariant?.priceDeltaInr ?? 0)
      : baseUnitPrice;
  const stockAvailable = activeVariant ? activeVariant.stockAvailable : product.stockAvailable;
  const offPct = discountPercent(baseUnitPrice, product.compareAtPriceInr);
  const isWishlisted = wishlistProductIds.includes(product.id);
  const isCompared = compareSlugs.includes(product.slug);

  const groupedSpecs = product.specs.reduce<Record<string, Array<{ label: string; value: string }>>>(
    (acc, sp) => {
      if (!acc[sp.group]) acc[sp.group] = [];
      acc[sp.group].push({ label: sp.label, value: sp.value });
      return acc;
    },
    {},
  );

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      setAuthModalMode('login');
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await apiRequest<{
        review: ProductResponse['reviews'][number];
        ratingAvg: number;
        reviewCount: number;
      }>(`/catalog/products/${product.slug}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              product: { ...prev.product, ratingAvg: res.ratingAvg, reviewCount: res.reviewCount },
              reviews: [res.review, ...prev.reviews],
            }
          : prev,
      );
      setReviewTitle('');
      setReviewComment('');
      pushToast({ type: 'success', title: 'Review Published' });
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Could not publish review',
        description: err instanceof Error ? err.message : 'Try again',
      });
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#04050a] pb-20 pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Breadcrumb */}
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <Link to="/" className="hover:text-white">
            Home
          </Link>
          <span>/</span>
          <Link to={`/catalog?category=${product.category.slug}`} className="hover:text-cyan-300">
            {product.category.name}
          </Link>
          <span>/</span>
          <span className="text-slate-200">{product.name}</span>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="ml-auto inline-flex items-center gap-1 text-slate-400 hover:text-cyan-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
        </div>

        <div className="grid gap-10 lg:grid-cols-12">
          {/* Left: Gallery + 3D Inspect Stage */}
          <div className="space-y-4 lg:col-span-6">
            <div
              onMouseMove={(e) => {
                if (!mode3d) return;
                const r = e.currentTarget.getBoundingClientRect();
                const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
                const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
                setTilt3d({ x: -ny * 10, y: nx * 12 });
              }}
              onMouseLeave={() => setTilt3d({ x: 0, y: 0 })}
              className="relative aspect-square overflow-hidden rounded-3xl glass-panel-neon bg-white p-6"
            >
              <div className="absolute right-4 top-4 z-10 flex gap-2">
                <button
                  type="button"
                  onClick={() => setMode3d((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold backdrop-blur-md transition ${
                    mode3d
                      ? 'border-purple-500/80 bg-slate-950/85 text-purple-200'
                      : 'border-slate-700 bg-slate-900/85 text-slate-300'
                  }`}
                >
                  <Rotate3d className="h-3.5 w-3.5" /> 3D Tilt
                </button>
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold backdrop-blur-md transition ${
                    zoomed
                      ? 'border-cyan-400 bg-slate-950/90 text-cyan-200'
                      : 'border-slate-700 bg-slate-900/85 text-slate-300'
                  }`}
                >
                  <ZoomIn className="h-3.5 w-3.5" /> {zoomed ? 'Reset Zoom' : 'Zoom'}
                </button>
              </div>

              <motion.img
                key={product.images[activeImageIdx]?.url}
                src={product.images[activeImageIdx]?.url || '/images/products/smartwatch-gadget.jpg'}
                alt={product.images[activeImageIdx]?.altText || product.name}
                initial={{ opacity: 0.4, scale: 0.96 }}
                animate={{
                  opacity: 1,
                  scale: zoomed ? 1.35 : 1,
                  rotateX: mode3d && !zoomed ? tilt3d.x : 0,
                  rotateY: mode3d && !zoomed ? tilt3d.y : 0,
                }}
                transition={{ type: 'spring', stiffness: 160, damping: 20 }}
                style={{ transformPerspective: 1000 }}
                className="h-full w-full cursor-crosshair object-contain"
                onClick={() => setZoomed((z) => !z)}
              />
            </div>

            {product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {product.images.map((img, i) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImageIdx(i)}
                    className={`aspect-square overflow-hidden rounded-2xl border bg-white p-2 transition ${
                      i === activeImageIdx
                        ? 'border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.4)]'
                        : 'border-slate-800 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={img.url} alt={img.altText} className="h-full w-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Configuration & Purchase Actions */}
          <div className="space-y-6 lg:col-span-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-3 py-0.5 font-semibold text-cyan-200">
                  {product.brand.name}
                </span>
                <span className="font-mono-tech text-slate-400">
                  SKU: {activeVariant?.sku || product.sku}
                </span>
                {offPct > 0 && (
                  <span className="rounded-full bg-red-600/90 px-2.5 py-0.5 font-mono-tech font-bold text-white">
                    SAVE {offPct}%
                  </span>
                )}
              </div>

              <h1 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">
                {product.name}
              </h1>
              <p className="mt-2 text-sm text-slate-300">{product.subtitle}</p>

              <div className="mt-3 flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1 text-amber-400">
                  <Star className="h-4 w-4 fill-current" />
                  <span className="font-mono-tech text-sm font-bold text-white">
                    {product.ratingAvg.toFixed(1)}
                  </span>
                  <span className="text-slate-400">({product.reviewCount} reviews)</span>
                </div>
                <span className="text-slate-600">|</span>
                {stockAvailable > 0 ? (
                  <span className="font-semibold text-emerald-400">
                    In Stock ({stockAvailable} available)
                  </span>
                ) : (
                  <span className="font-semibold text-red-400">Out of Stock</span>
                )}
              </div>
            </div>

            {/* Pricing Card */}
            <div className="rounded-2xl glass-panel p-5">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-orbit text-3xl font-black text-white">
                  {formatInr(unitPrice)}
                </span>
                {product.compareAtPriceInr && product.compareAtPriceInr > baseUnitPrice && (
                  <span className="font-mono-tech text-base text-slate-500 line-through">
                    {formatInr(product.compareAtPriceInr)}
                  </span>
                )}
                <span className="text-xs text-slate-400">incl. GST</span>
              </div>

              {product.wholesalePriceInr && (
                <div className="mt-3 flex items-center justify-between rounded-xl border border-purple-500/30 bg-purple-950/30 px-3.5 py-2 text-xs">
                  <span className="flex items-center gap-1.5 text-purple-200">
                    <Zap className="h-4 w-4 text-cyan-300" />
                    Wholesale Tier ({product.wholesaleMinQty}+ units):{' '}
                    <strong className="font-mono-tech text-cyan-200">
                      {formatInr(product.wholesalePriceInr + (activeVariant?.priceDeltaInr ?? 0))}/unit
                    </strong>
                  </span>
                  {wholesaleEligible && (
                    <span className="rounded bg-cyan-500/20 px-2 py-0.5 font-semibold text-cyan-300">
                      Applied!
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Variants */}
            {product.variants.length > 0 && (
              <div>
                <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Edition / Variant
                </h2>
                <div className="flex flex-wrap gap-2.5">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                        v.id === activeVariant?.id
                          ? 'border-cyan-400 bg-cyan-500/15 text-white shadow-[0_0_16px_rgba(34,211,238,0.25)]'
                          : 'border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-purple-400/60'
                      }`}
                    >
                      {v.colorHex && (
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/30"
                          style={{ backgroundColor: v.colorHex }}
                        />
                      )}
                      <span>{v.name}</span>
                      {v.priceDeltaInr > 0 && (
                        <span className="font-mono-tech text-[11px] text-cyan-300">
                          +{formatInr(v.priceDeltaInr)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity & CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-xl border border-slate-700 bg-slate-900/90 p-1">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="p-2 text-slate-300 hover:text-white"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-[36px] text-center font-mono-tech text-sm font-bold text-white">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, stockAvailable), q + 1))}
                  aria-label="Increase quantity"
                  className="p-2 text-slate-300 hover:text-white"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={stockAvailable <= 0}
                onClick={() => addToCart(product.id, activeVariant?.id ?? null, qty)}
                className="neon-cta-primary flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-bold text-white disabled:opacity-45"
              >
                <ShoppingBag className="h-4 w-4" />
                {stockAvailable > 0 ? 'Add to Bag' : 'Out of Stock'}
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className={`flex h-12 w-12 items-center justify-center rounded-xl border transition ${
                  isWishlisted
                    ? 'border-red-500 bg-red-500/20 text-red-400'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-purple-400'
                }`}
              >
                <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => toggleCompare(product.slug)}
                aria-label="Compare specs"
                className={`flex h-12 w-12 items-center justify-center rounded-xl border transition ${
                  isCompared
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400'
                }`}
              >
                <Scale className="h-5 w-5" />
              </button>
            </div>

            {/* Highlights & Trust */}
            <div className="space-y-2.5 border-t border-slate-800/80 pt-5 text-sm text-slate-300">
              <p className="leading-relaxed">{product.description}</p>
              <ul className="mt-3 grid gap-2 pt-2 sm:grid-cols-2">
                {product.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2 text-xs text-slate-200">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <Truck className="h-4 w-4 text-cyan-400" />
                <span>Free Pan-India shipping above ₹1,999</span>
              </div>
              <div className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <ShieldCheck className="h-4 w-4 text-purple-400" />
                <span>Deferred Checkout · Genuine Warranty</span>
              </div>
            </div>
          </div>
        </div>

        {/* Technical Specifications Matrix */}
        {Object.keys(groupedSpecs).length > 0 && (
          <section className="mt-14 rounded-3xl glass-panel p-6 sm:p-8">
            <h2 className="mb-6 font-display text-2xl font-bold text-white">
              Technical Specifications
            </h2>
            <div className="grid gap-6 md:grid-cols-2">
              {Object.entries(groupedSpecs).map(([group, rows]) => (
                <div key={group} className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
                  <h3 className="mb-3 font-mono-tech text-xs font-bold uppercase tracking-wider text-cyan-300">
                    {group}
                  </h3>
                  <dl className="divide-y divide-slate-800/70 text-xs">
                    {rows.map((r) => (
                      <div key={r.label} className="flex justify-between gap-4 py-2.5">
                        <dt className="text-slate-400">{r.label}</dt>
                        <dd className="text-right font-medium text-white">{r.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Reviews Section */}
        <section className="mt-14 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <h2 className="font-display text-2xl font-bold text-white">
              Verified & Sample Reviews ({reviews.length})
            </h2>
            {reviews.map((rev) => (
              <div key={rev.id} className="rounded-2xl glass-panel p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-amber-400">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <h4 className="mt-2 font-display text-sm font-bold text-white">{rev.title}</h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">{rev.comment}</p>
                <div className="mt-2 text-[11px] text-cyan-300">{rev.authorName}</div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5">
            <form onSubmit={handleReviewSubmit} className="rounded-3xl glass-panel-neon p-6">
              <h3 className="font-display text-lg font-bold text-white">Write a Review</h3>
              <p className="mt-1 text-xs text-slate-400">
                Share hands-on telemetry, flight, or optics feedback.
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Rating</label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} Stars
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Headline (e.g., Rock-solid 8K stabilization)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white"
                />
                <textarea
                  required
                  rows={4}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Describe build quality, performance, and delivery..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="neon-cta-primary w-full rounded-xl py-2.5 text-xs font-bold text-white"
                >
                  {user ? (submittingReview ? 'Publishing...' : 'Submit Review') : 'Sign In to Review'}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* Related Products */}
        {related.length > 0 && (
          <section className="mt-14 border-t border-slate-800/80 pt-10">
            <h2 className="mb-6 font-display text-2xl font-bold text-white">
              Related Hardware
            </h2>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p, idx) => (
                <ProductCard key={p.id} product={p} index={idx} />
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
