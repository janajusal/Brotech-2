import { motion } from 'motion/react';
import { Heart, Scale, ShoppingBag, Star, Zap } from 'lucide-react';
import { Link } from 'react-router';
import { discountPercent, formatInr } from '@shared/constants/store';
import type { ProductCardDto } from '@/lib/api';
import { useStore } from '@/context/StoreContext';

interface ProductCardProps {
  product: ProductCardDto;
  index?: number;
}

export function ProductCard({ product, index = 0 }: ProductCardProps) {
  const { wishlistProductIds, toggleWishlist, addToCart, compareSlugs, toggleCompare } =
    useStore();
  const isWishlisted = wishlistProductIds.includes(product.id);
  const isCompared = compareSlugs.includes(product.slug);
  const offPct = discountPercent(product.priceInr, product.compareAtPriceInr);

  const hasHoverImg = Boolean(product.hoverImage && product.hoverImage !== product.primaryImage);

  return (
    <motion.article
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.05, 0.25) }}
      className="group relative flex flex-col overflow-hidden rounded-2xl glass-panel transition-all duration-300 hover:-translate-y-1 hover:border-purple-500/45 hover:shadow-[0_0_32px_-8px_rgba(147,51,234,0.4)]"
    >
      {/* Top Neon Accent Hairline */}
      <div
        className="h-[2px] w-full opacity-70 transition-opacity group-hover:opacity-100"
        style={{
          background: `linear-gradient(90deg, transparent, ${product.category.accentColor}, #22d3ee, transparent)`,
        }}
      />

      {/* Image Viewport */}
      <div className="relative aspect-[4/3] overflow-hidden bg-[#05070e] p-3">
        {/* Badges */}
        <div className="absolute left-3 top-3 z-10 flex flex-wrap gap-1.5">
          {offPct > 0 && (
            <span className="rounded-full bg-red-600/90 px-2.5 py-0.5 font-mono-tech text-[11px] font-bold text-white shadow-[0_0_12px_rgba(239,68,68,0.5)]">
              -{offPct}%
            </span>
          )}
          {product.isNewArrival && (
            <span className="rounded-full border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              New
            </span>
          )}
          {product.isBestseller && (
            <span className="rounded-full border border-purple-400/50 bg-purple-600/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-purple-200">
              Bestseller
            </span>
          )}
        </div>

        {/* Wishlist & Compare floating controls */}
        <div className="absolute right-3 top-3 z-10 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className={`flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition ${
              isWishlisted
                ? 'border-red-500/60 bg-red-500/20 text-red-400 shadow-[0_0_12px_rgba(239,68,68,0.45)]'
                : 'border-slate-700/60 bg-slate-950/70 text-slate-300 hover:border-purple-400/60 hover:text-white'
            }`}
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(product.slug)}
            aria-label="Toggle product comparison"
            title="Compare specs"
            className={`flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition ${
              isCompared
                ? 'border-cyan-400/70 bg-cyan-500/25 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.45)]'
                : 'border-slate-700/60 bg-slate-950/70 text-slate-300 hover:border-cyan-400/60 hover:text-cyan-200'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
          </button>
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="relative block h-full w-full overflow-hidden rounded-xl bg-white p-2 shadow-[inset_0_0_20px_rgba(15,23,42,0.06)] ring-1 ring-purple-500/25"
        >
          <img
            src={product.primaryImage}
            alt={product.name}
            loading="lazy"
            className={`h-full w-full object-contain transition-all duration-500 ${
              hasHoverImg
                ? 'group-hover:scale-105 group-hover:opacity-0'
                : 'group-hover:scale-105'
            }`}
          />
          {hasHoverImg && product.hoverImage && (
            <img
              src={product.hoverImage}
              alt={`${product.name} alternate view`}
              loading="lazy"
              className="absolute inset-0 h-full w-full scale-95 rounded-xl bg-white object-contain p-2 opacity-0 transition-all duration-500 group-hover:scale-105 group-hover:opacity-100"
            />
          )}
        </Link>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-slate-400">
            <span className="text-cyan-300/90">{product.brand.name}</span>
            <span>{product.category.name}</span>
          </div>

          <Link to={`/product/${product.slug}`} className="mt-1.5 block">
            <h3 className="line-clamp-1 font-display text-base font-bold text-white transition-colors group-hover:text-cyan-200">
              {product.name}
            </h3>
          </Link>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400">
            {product.subtitle}
          </p>
        </div>

        <div className="mt-4 space-y-3">
          {/* Rating + Stock */}
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1 text-amber-400">
              <Star className="h-3.5 w-3.5 fill-current" />
              <span className="font-mono-tech font-semibold text-slate-200">
                {product.ratingAvg.toFixed(1)}
              </span>
              <span className="text-slate-500">({product.reviewCount})</span>
            </div>
            {product.stockAvailable <= 0 ? (
              <span className="font-medium text-red-400">Out of Stock</span>
            ) : product.stockAvailable <= 5 ? (
              <span className="font-medium text-amber-300">
                Only {product.stockAvailable} left
              </span>
            ) : (
              <span className="text-emerald-400/90">In Stock</span>
            )}
          </div>

          {/* Wholesale Tier Hint */}
          {product.wholesalePriceInr && (
            <div className="flex items-center gap-1.5 rounded-lg border border-purple-500/20 bg-purple-950/25 px-2.5 py-1 text-[11px] text-purple-200">
              <Zap className="h-3 w-3 text-cyan-300" />
              <span>
                Wholesale {product.wholesaleMinQty}+ units:{' '}
                <strong className="font-mono-tech text-cyan-200">
                  {formatInr(product.wholesalePriceInr)}
                </strong>
              </span>
            </div>
          )}

          {/* Price + Add to Cart */}
          <div className="flex items-end justify-between gap-2 border-t border-slate-800/80 pt-3">
            <div>
              <div className="font-mono-tech text-lg font-bold text-white">
                {formatInr(product.priceInr)}
              </div>
              {product.compareAtPriceInr && product.compareAtPriceInr > product.priceInr && (
                <div className="font-mono-tech text-xs text-slate-500 line-through">
                  {formatInr(product.compareAtPriceInr)}
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={product.stockAvailable <= 0}
              onClick={() => addToCart(product.id, product.defaultVariantId, 1)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_16px_rgba(147,51,234,0.45)] transition hover:from-purple-500 hover:to-cyan-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>
      </div>
    </motion.article>
  );
}
