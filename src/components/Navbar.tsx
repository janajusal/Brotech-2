import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  Heart,
  LayoutGrid,
  Menu,
  PackageSearch,
  Scale,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { formatInr, STORE_INFO } from '@shared/constants/store';
import { apiRequest, type CategoryDto, type ProductCardDto } from '@/lib/api';
import { useStore } from '@/context/StoreContext';
import { BrandLogo } from './BrandLogo';

interface NavbarProps {
  categories: CategoryDto[];
  announcementText?: string;
}

export function Navbar({ categories, announcementText }: NavbarProps) {
  const navigate = useNavigate();
  const {
    user,
    wishlistProductIds,
    cart,
    setIsCartOpen,
    setAuthModalMode,
    compareSlugs,
  } = useStore();

  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<{
    products: ProductCardDto[];
    categories: CategoryDto[];
  }>({ products: [], categories: [] });
  const [catsOpen, setCatsOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions({ products: [], categories: [] });
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{
          products: ProductCardDto[];
          categories: CategoryDto[];
        }>(`/catalog/suggestions?q=${encodeURIComponent(trimmed)}`);
        setSuggestions(res);
      } catch {
        setSuggestions({ products: [], categories: [] });
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSearchFocused(false);
    navigate(`/catalog?q=${encodeURIComponent(query.trim())}`);
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-purple-500/20 bg-[#04050a]/90 backdrop-blur-2xl">
      {/* A. Animated Announcement Bar */}
      <div className="announcement-shimmer border-b border-purple-500/25 px-4 py-1.5 text-xs text-slate-100">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div className="flex items-center gap-2 truncate">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
            <span className="truncate font-medium">
              {announcementText ||
                `Free Pan-India Express Shipping Above ₹1,999 • Code NEON15 • ${STORE_INFO.tradeMode} Dispatch from Jaleswar, Odisha`}
            </span>
          </div>
          <div className="hidden shrink-0 items-center gap-4 text-[11px] font-medium text-slate-200 md:flex">
            <Link to="/track-order" className="hover:text-cyan-300">
              Track Order
            </Link>
            <span className="text-slate-600">|</span>
            <a href="#footer-contact" className="hover:text-cyan-300">
              Help: {STORE_INFO.phones[0]}
            </a>
          </div>
        </div>
      </div>

      {/* B. Main Header Row */}
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 lg:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-xl border border-slate-800 bg-slate-900/70 p-2 text-slate-200 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <BrandLogo />
        </div>

        {/* Animated Search with Live Suggestions */}
        <div ref={searchBoxRef} className="relative hidden flex-1 max-w-xl md:block">
          <form onSubmit={handleSearchSubmit}>
            <div
              className={`relative flex items-center overflow-hidden rounded-2xl border transition-all duration-300 ${
                searchFocused
                  ? 'border-cyan-400/70 bg-[#0b0f1e] shadow-[0_0_24px_-6px_rgba(34,211,238,0.55)]'
                  : 'border-slate-700/70 bg-slate-900/70 hover:border-purple-500/50'
              }`}
            >
              <Search className="ml-4 h-4 w-4 shrink-0 text-cyan-300" />
              <input
                type="search"
                value={query}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search drones, 8K cameras, RC hypercars, M3 Max, gimbals..."
                aria-label="Search BRO TECH catalog"
                className="w-full bg-transparent px-3 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                className="mr-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:brightness-110"
              >
                Search
              </button>
            </div>
          </form>

          <AnimatePresence>
            {searchFocused &&
              (suggestions.products.length > 0 || suggestions.categories.length > 0) && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-cyan-500/40 bg-[#060914] p-3 shadow-[0_24px_60px_rgba(0,0,0,0.95)]"
                >
                  {suggestions.categories.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5 border-b border-slate-800 pb-2">
                      {suggestions.categories.map((cat) => (
                        <Link
                          key={cat.id}
                          to={`/catalog?category=${cat.slug}`}
                          onClick={() => setSearchFocused(false)}
                          className="rounded-lg border border-purple-500/30 bg-purple-950/40 px-2.5 py-1 text-xs font-medium text-purple-200 hover:border-cyan-400"
                        >
                          {cat.name}
                        </Link>
                      ))}
                    </div>
                  )}
                  <div className="space-y-1">
                    {suggestions.products.map((prod) => (
                      <Link
                        key={prod.id}
                        to={`/product/${prod.slug}`}
                        onClick={() => setSearchFocused(false)}
                        className="flex items-center justify-between gap-3 rounded-xl p-2 transition hover:bg-slate-800/70"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={prod.primaryImage}
                            alt={prod.name}
                            className="h-10 w-10 rounded-lg bg-white object-contain p-1"
                          />
                          <div>
                            <div className="text-sm font-semibold text-white">{prod.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {prod.brand.name} · {prod.category.name}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-tech text-sm font-bold text-cyan-300">
                          {formatInr(prod.priceInr)}
                        </span>
                      </Link>
                    ))}
                  </div>
                </motion.div>
              )}
          </AnimatePresence>
        </div>

        {/* Right Action Icons */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className="hidden items-center gap-1.5 rounded-xl border border-purple-500/50 bg-purple-600/20 px-3 py-2 text-xs font-semibold text-purple-200 shadow-[0_0_16px_rgba(147,51,234,0.3)] transition hover:bg-purple-600/35 sm:inline-flex"
            >
              <ShieldCheck className="h-4 w-4 text-cyan-300" />
              Admin
            </Link>
          )}

          {compareSlugs.length > 0 && (
            <Link
              to="/compare"
              title="Compare selected products"
              className="relative hidden items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 sm:inline-flex"
            >
              <Scale className="h-4 w-4" />
              <span>{compareSlugs.length}</span>
            </Link>
          )}

          {user ? (
            <Link
              to="/account"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/75 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:text-white"
            >
              <User className="h-4 w-4 text-cyan-300" />
              <span className="hidden max-w-[96px] truncate sm:inline">{user.name}</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalMode('login')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/75 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-purple-400/70 hover:text-white"
            >
              <User className="h-4 w-4 text-purple-300" />
              <span className="hidden sm:inline">My Account</span>
            </button>
          )}

          <Link
            to="/account?tab=wishlist"
            aria-label="Wishlist"
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/75 text-slate-200 transition hover:border-red-400/60 hover:text-red-300"
          >
            <Heart className="h-4 w-4" />
            {wishlistProductIds.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 font-mono-tech text-[10px] font-bold text-white">
                {wishlistProductIds.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            aria-label="Open shopping cart"
            className="relative flex h-10 items-center gap-2 rounded-xl border border-purple-500/45 bg-gradient-to-r from-purple-900/50 to-blue-900/45 px-3 text-slate-100 shadow-[0_0_18px_-4px_rgba(147,51,234,0.5)] transition hover:border-cyan-400"
          >
            <ShoppingBag className="h-4 w-4 text-cyan-300" />
            <span className="hidden font-mono-tech text-xs font-bold sm:inline">
              {cart.itemCount}
            </span>
            {cart.itemCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-cyan-400 px-1 font-mono-tech text-[10px] font-extrabold text-slate-950 sm:hidden">
                {cart.itemCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Sub-Nav Bar: All Categories Mega Menu + Quick Category Links */}
      <div className="hidden border-t border-slate-800/70 bg-[#060811]/90 lg:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-2 text-xs">
          <div className="flex items-center gap-5">
            {/* Categories Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setCatsOpen(true)}
              onMouseLeave={() => setCatsOpen(false)}
            >
              <button
                type="button"
                onClick={() => setCatsOpen((o) => !o)}
                className="inline-flex items-center gap-2 rounded-xl border border-purple-500/35 bg-slate-900/80 px-3.5 py-1.5 font-semibold text-white transition hover:border-cyan-400/70"
              >
                <LayoutGrid className="h-3.5 w-3.5 text-cyan-300" />
                All Categories
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              <AnimatePresence>
                {catsOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    className="absolute left-0 top-full z-50 mt-2 grid w-[560px] grid-cols-2 gap-2 rounded-2xl glass-panel-neon p-3"
                  >
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/catalog?category=${cat.slug}`}
                        onClick={() => setCatsOpen(false)}
                        className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-slate-800/70"
                      >
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          className="h-10 w-10 rounded-lg bg-white object-contain p-1"
                        />
                        <div>
                          <div className="font-display font-semibold text-white">{cat.name}</div>
                          <div className="line-clamp-1 text-[11px] text-slate-400">
                            {cat.description}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <nav className="flex items-center gap-5 font-medium text-slate-300">
              <Link to="/" className="transition hover:text-cyan-300">
                Home
              </Link>
              {categories.slice(0, 6).map((cat) => (
                <Link
                  key={cat.id}
                  to={`/catalog?category=${cat.slug}`}
                  className="transition hover:text-cyan-300"
                >
                  {cat.name}
                </Link>
              ))}
              <Link
                to="/catalog?offer=limited"
                className="font-semibold text-red-400 transition hover:text-red-300"
              >
                Flash Deals
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-4 text-slate-400">
            <Link to="/compare" className="inline-flex items-center gap-1 hover:text-cyan-300">
              <Scale className="h-3.5 w-3.5" />
              Compare
            </Link>
            <Link to="/track-order" className="inline-flex items-center gap-1 hover:text-cyan-300">
              <PackageSearch className="h-3.5 w-3.5" />
              Track Order
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm lg:hidden"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              className="fixed bottom-0 left-0 top-0 z-50 flex w-80 flex-col border-r border-purple-500/30 bg-[#070912] p-5 lg:hidden"
            >
              <div className="mb-4 flex items-center justify-between">
                <BrandLogo showTagline={false} />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  handleSearchSubmit(e);
                  setMobileMenuOpen(false);
                }}
                className="mb-4"
              >
                <div className="flex items-center rounded-xl border border-slate-700 bg-slate-900 px-3 py-2">
                  <Search className="mr-2 h-4 w-4 text-cyan-300" />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search BRO TECH..."
                    className="w-full bg-transparent text-sm text-white placeholder-slate-400 focus:outline-none"
                  />
                </div>
              </form>

              <div className="flex-1 space-y-1 overflow-y-auto text-sm">
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-xl px-3 py-2.5 font-medium text-white hover:bg-slate-800/70"
                >
                  Home
                </Link>
                <Link
                  to="/catalog"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-xl px-3 py-2.5 font-medium text-cyan-300 hover:bg-slate-800/70"
                >
                  All Products
                </Link>
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/catalog?category=${cat.slug}`}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block rounded-xl px-3 py-2 text-slate-300 hover:bg-slate-800/70 hover:text-white"
                  >
                    {cat.name}
                  </Link>
                ))}
                <Link
                  to="/compare"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-xl px-3 py-2 text-slate-300 hover:bg-slate-800/70"
                >
                  Compare Specs ({compareSlugs.length})
                </Link>
                <Link
                  to="/track-order"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-xl px-3 py-2 text-slate-300 hover:bg-slate-800/70"
                >
                  Track Order
                </Link>
                {user?.role === 'admin' && (
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block rounded-xl bg-purple-600/20 px-3 py-2.5 font-semibold text-purple-200"
                  >
                    Admin Console
                  </Link>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
