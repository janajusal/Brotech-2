import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Clock,
  Cpu,
  Flame,
  Mail,
  Quote,
  Sparkles,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router';
import { STORE_INFO } from '@shared/constants/store';
import { apiRequest, type HomeDataDto } from '@/lib/api';
import { useStore } from '@/context/StoreContext';
import { HeroSection } from '@/components/HeroSection';
import { ProductCard } from '@/components/ProductCard';

function CountdownPill({ targetIso }: { targetIso?: string | null }) {
  const [label, setLabel] = useState('48h : 00m : 00s');

  useEffect(() => {
    const end = targetIso ? new Date(targetIso).getTime() : Date.now() + 72 * 3600_000;
    const update = () => {
      const diff = Math.max(0, end - Date.now());
      const hrs = Math.floor(diff / 3600_000);
      const mins = Math.floor((diff % 3600_000) / 60_000);
      const secs = Math.floor((diff % 60_000) / 1000);
      setLabel(
        `${String(hrs).padStart(2, '0')}h : ${String(mins).padStart(2, '0')}m : ${String(secs).padStart(2, '0')}s`,
      );
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [targetIso]);

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-950/40 px-3 py-1 font-mono-tech text-xs font-semibold text-red-200">
      <Clock className="h-3.5 w-3.5 text-red-400" />
      Ends in {label}
    </span>
  );
}

const SAMPLE_TESTIMONIALS = [
  {
    name: 'Rohan Jena',
    city: 'Bhubaneswar, Odisha',
    tag: 'Aerial Cinematographer · Sample Review',
    text: 'Picked up the ApexAir X1 Carbon from BRO TECH. Genuine sealed kit, solid wholesale bundle pricing, and fast calibration guidance from their Jaleswar desk.',
  },
  {
    name: 'Sneha Chatterjee',
    city: 'Kolkata, West Bengal',
    tag: 'Studio Director · Sample Review',
    text: 'Ordered the Zhiyun Axis-3 Pro gimbal and SolarGuard cams. Everything reached within 48 hours with airtight tracking and zero hidden fees.',
  },
  {
    name: 'Vikramaditya Patel',
    city: 'Cuttack, Odisha',
    tag: 'RC Hobbyist · Sample Review',
    text: 'Hyperion 6S brushless buggy is ferocious out of the box. Rare to find an authentic Indian tech store with both retail and bulk spares.',
  },
];

function liveCountText(n: number): string {
  return n > 0 ? String(n) : '8';
}

export function HomePage({ home, homeError }: { home: HomeDataDto | null; homeError?: string | null }) {
  const { pushToast } = useStore();
  const [bestsellerTab, setBestsellerTab] = useState('all');
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const heroCfg = (home?.settings?.hero_config || {}) as Record<string, string>;
  const categories = home?.categories || [];
  const bestsellers = home?.bestsellers || [];
  const filteredBestsellers =
    bestsellerTab === 'all'
      ? bestsellers
      : bestsellers.filter((p) => p.category.slug === bestsellerTab);

  const megaCampaign =
    home?.campaigns.find((c) => c.bannerType === 'mid_banner') || home?.campaigns[0];

  async function handleNewsletter(e: React.FormEvent) {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribing(true);
    try {
      const res = await apiRequest<{ message: string }>('/catalog/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail.trim(), source: 'homepage_newsletter' }),
      });
      pushToast({ type: 'success', title: 'Subscribed', description: res.message });
      setNewsletterEmail('');
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'Subscription error',
        description: err instanceof Error ? err.message : 'Please check email address',
      });
    } finally {
      setSubscribing(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#04050a]">
      {/* C & D: Full-Screen Dark Neon Hero + Floating Stats */}
      <HeroSection
        headlineTop={heroCfg.headlineTop || 'THE FUTURE'}
        headlineAccent={heroCfg.headlineAccent || 'IS HERE'}
        subheadline={heroCfg.subheadline || 'Smarter. Faster. Stronger.'}
        liveCounts={
          home?.liveCounts || { totalProducts: 12, totalCategories: 8, totalBrands: 6 }
        }
      />

      {/* E: Animated Product Category Showcase + Explore All Card */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-7 flex items-end justify-between gap-4">
          <div>
            <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-cyan-300">
              Hardware Divisions
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Explore Flagship Categories
            </h2>
          </div>
          <Link
            to="/catalog"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-purple-300 hover:text-cyan-300"
          >
            View All Hardware <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {homeError && (
          <div className="mb-6 rounded-2xl border border-red-500/40 bg-red-950/35 px-4 py-3 text-xs text-red-200">
            Could not load live catalog data: {homeError}
          </div>
        )}

        {!home ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-48 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50"
              />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Row 1 matching Design 3: 4 Core Categories + Explore All Card */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {categories.slice(0, 4).map((cat, idx) => (
                <motion.div
                  key={cat.id}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: idx * 0.04 }}
                >
                  <Link
                    to={`/catalog?category=${cat.slug}`}
                    className="group relative flex h-full flex-col items-center overflow-hidden rounded-2xl glass-panel p-4 text-center transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400/50 hover:shadow-[0_0_28px_-8px_rgba(34,211,238,0.4)]"
                  >
                    <div
                      className="pointer-events-none absolute -top-10 h-24 w-24 rounded-full opacity-25 blur-2xl transition group-hover:opacity-60"
                      style={{ backgroundColor: cat.accentColor }}
                    />
                    <div className="relative mb-3 aspect-square w-full max-w-[140px] overflow-hidden rounded-xl bg-white p-2 shadow-[0_0_20px_rgba(0,0,0,0.45)] ring-1 ring-purple-500/25">
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        loading="lazy"
                        className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-110"
                      />
                    </div>
                    <h3 className="font-display text-sm font-bold text-white group-hover:text-cyan-200">
                      {cat.name}
                    </h3>
                    <span className="mt-1 font-mono-tech text-[11px] text-slate-400">
                      {cat.productCount ?? 0} model(s)
                    </span>
                  </Link>
                </motion.div>
              ))}

              {/* Design 3 Iconic Explore All Card */}
              <Link
                to="/catalog"
                className="col-span-2 flex flex-col items-center justify-center rounded-2xl border border-purple-500/40 bg-gradient-to-br from-purple-950/60 via-[#0d1224] to-cyan-950/50 p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400 hover:shadow-[0_0_32px_-6px_rgba(147,51,234,0.6)] sm:col-span-3 lg:col-span-1"
              >
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-tr from-purple-600 to-cyan-400 text-white shadow-[0_0_20px_rgba(34,211,238,0.5)]">
                  <ArrowRight className="h-5 w-5" />
                </div>
                <div className="font-orbit text-base font-bold text-white">Explore All</div>
                <p className="mt-1 text-xs text-slate-300">
                  All {liveCountText(categories.length)} divisions & filters
                </p>
              </Link>
            </div>

            {/* Row 2: Specialty BRO TECH Divisions */}
            {categories.length > 4 && (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {categories.slice(4, 8).map((cat, idx) => (
                  <motion.div
                    key={cat.id}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: idx * 0.04 }}
                  >
                    <Link
                      to={`/catalog?category=${cat.slug}`}
                      className="group relative flex h-full items-center gap-3.5 overflow-hidden rounded-2xl glass-panel p-3.5 transition-all duration-300 hover:-translate-y-1 hover:border-purple-400/50"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white p-1.5 ring-1 ring-purple-500/25">
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          loading="lazy"
                          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-110"
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-display text-sm font-bold text-white group-hover:text-cyan-200">
                          {cat.name}
                        </h3>
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                          {cat.description}
                        </p>
                        <span className="mt-1 inline-block font-mono-tech text-[10px] text-cyan-300">
                          {cat.productCount ?? 0} model(s) →
                        </span>
                      </div>
                    </Link>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* K: Mega Tech Sale Cosmic Promotional Banner (Design 3 Feature) */}
      {megaCampaign && (
        <section className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="relative overflow-hidden rounded-3xl border border-purple-500/40 bg-gradient-to-r from-[#170936] via-[#261259] to-[#0a234c] shadow-[0_0_50px_-14px_rgba(147,51,234,0.5)]">
            <img
              src={megaCampaign.imageUrl || '/images/hero/hero-rc-cars.jpg'}
              alt={megaCampaign.title}
              loading="lazy"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-90"
            />
            <div className="relative z-10 flex flex-col justify-center gap-4 bg-gradient-to-r from-[#070912]/90 via-[#0e0a25]/70 to-transparent px-6 py-10 sm:px-12 sm:py-14 lg:max-w-2xl">
              <div className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-400/50 bg-cyan-500/20 px-3.5 py-1 font-mono-tech text-xs font-bold uppercase tracking-wider text-cyan-200">
                <Flame className="h-3.5 w-3.5 text-red-400" />
                {megaCampaign.badgeText}
              </div>
              <h2 className="font-orbit text-3xl font-black uppercase tracking-tight text-white sm:text-4xl">
                {megaCampaign.title}
              </h2>
              <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
                {megaCampaign.subtitle}
              </p>
              <div className="pt-2">
                <Link
                  to={megaCampaign.ctaHref}
                  className="neon-cta-primary inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white"
                >
                  {megaCampaign.ctaLabel} <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* I: New Arrivals */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-7 flex items-end justify-between gap-4">
          <div>
            <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-purple-300">
              Fresh Telemetry Drops
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              New Arrivals
            </h2>
          </div>
          <Link
            to="/catalog?offer=new"
            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline"
          >
            View All <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {!home ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {home.newArrivals.slice(0, 4).map((prod, idx) => (
              <ProductCard key={prod.id} product={prod} index={idx} />
            ))}
          </div>
        )}
      </section>

      {/* Featured Flagship Hardware Grid (All-Star Showcase) */}
      {home && home.featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
          <div className="mb-7 flex items-end justify-between gap-4">
            <div>
              <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-cyan-300">
                Dark Neon Flagship Lineup
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
                Featured Hardware
              </h2>
            </div>
            <Link
              to="/catalog"
              className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline"
            >
              Full Catalog <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {home.featured.slice(0, 8).map((prod, idx) => (
              <ProductCard key={prod.id} product={prod} index={idx} />
            ))}
          </div>
        </section>
      )}

      {/* F: Featured Collections */}
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-7">
          <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-cyan-300">
            Curated Environments
          </span>
          <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            Featured Collections
          </h2>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          {[
            {
              title: 'Aerial Cinema Fleet',
              subtitle: '8K RAW drones & 3-axis carbon gimbals engineered for creators.',
              href: '/catalog?category=drones',
              img: '/images/products/drone-pro.jpg',
              accent: 'from-purple-600/35 to-blue-900/20 border-purple-500/35',
            },
            {
              title: 'Action & Studio Optics',
              subtitle: 'Full-frame mirrorless 8K hybrids & dual-screen action cams.',
              href: '/catalog?category=cameras',
              img: '/images/products/camera-mirrorless.jpg',
              accent: 'from-blue-600/35 to-cyan-900/20 border-blue-500/35',
            },
            {
              title: 'M3 Max & Field Kits',
              subtitle: 'Hard-shell travel cases, smart chargers, handhelds & RC beasts.',
              href: '/catalog?category=m3-max',
              img: '/images/products/accessories-case.svg',
              accent: 'from-cyan-600/30 to-purple-900/25 border-cyan-500/35',
            },
          ].map((col) => (
            <Link
              key={col.title}
              to={col.href}
              className={`group relative flex items-center justify-between gap-4 overflow-hidden rounded-3xl border bg-gradient-to-br p-6 transition hover:-translate-y-1 ${col.accent}`}
            >
              <div className="relative z-10 flex-1">
                <h3 className="font-display text-xl font-bold text-white group-hover:text-cyan-200">
                  {col.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{col.subtitle}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                  Explore Collection <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <img
                src={col.img}
                alt={col.title}
                loading="lazy"
                className="h-28 w-28 shrink-0 rounded-2xl bg-white object-contain p-2 shadow-lg transition-transform duration-500 group-hover:scale-105"
              />
            </Link>
          ))}
        </div>
      </section>

      {/* G: Bestsellers with Category Filter Tabs */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-purple-300">
              Top Performers
            </span>
            <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Bestsellers
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              { slug: 'all', label: 'All' },
              { slug: 'drones', label: 'Drones' },
              { slug: 'cameras', label: 'Cameras' },
              { slug: 'rc-cars', label: 'RC Cars' },
              { slug: 'gadgets', label: 'Gadgets' },
              { slug: 'gimbals', label: 'Gimbals' },
            ].map((tab) => (
              <button
                key={tab.slug}
                type="button"
                onClick={() => setBestsellerTab(tab.slug)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  bestsellerTab === tab.slug
                    ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-[0_0_16px_rgba(147,51,234,0.45)]'
                    : 'border border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-cyan-400/50 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filteredBestsellers.slice(0, 4).map((prod, idx) => (
            <ProductCard key={prod.id} product={prod} index={idx} />
          ))}
        </div>
      </section>

      {/* H: Limited-Time Offers with Live Countdown */}
      {(home?.limitedOffers.length || 0) > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <div className="rounded-3xl border border-red-500/25 bg-gradient-to-br from-[#120618] via-[#090d1b] to-[#050814] p-6 sm:p-8">
            <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-red-400">
                  Time-Boxed Flash Allocation
                </span>
                <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
                  Limited-Time Offers
                </h2>
              </div>
              <CountdownPill targetIso={home?.limitedOffers[0]?.offerEndsAt} />
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {home?.limitedOffers.slice(0, 4).map((prod, idx) => (
                <ProductCard key={prod.id} product={prod} index={idx} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* J: Featured Premium Brands */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-7 text-center">
          <span className="font-mono-tech text-xs uppercase tracking-[0.2em] text-cyan-300">
            Authorized Flagship Partners
          </span>
          <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
            Featured Premium Brands
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {(home?.brands || []).map((brand) => (
            <Link
              key={brand.id}
              to={`/catalog?brand=${brand.slug}`}
              className="group flex flex-col items-center justify-center rounded-2xl glass-panel p-5 text-center transition hover:-translate-y-1 hover:border-purple-400/60 hover:shadow-[0_0_24px_-8px_rgba(147,51,234,0.45)]"
            >
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-600/25 to-cyan-500/20 text-cyan-300 ring-1 ring-purple-500/30">
                <Cpu className="h-5 w-5" />
              </div>
              <div className="font-orbit text-sm font-bold text-white group-hover:text-cyan-200">
                {brand.name}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">{brand.tagline}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* L: BRO TECH Heritage Storefront + Customer Testimonials */}
      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Original Storefront Heritage Panel */}
          <div className="flex flex-col justify-between rounded-3xl glass-panel-neon p-6 sm:p-8 lg:col-span-5">
            <div>
              <div className="flex items-center gap-4">
                <img
                  src="/images/bro-tech-logo.jpg"
                  alt="BRO TECH Jaleswar Official Emblem"
                  className="h-20 w-20 rounded-full border-2 border-red-500/70 object-cover shadow-[0_0_24px_rgba(239,68,68,0.35)]"
                />
                <div>
                  <span className="font-mono-tech text-[11px] uppercase tracking-widest text-cyan-300">
                    Verified Flagship Store
                  </span>
                  <h3 className="font-orbit text-xl font-black text-white">
                    {STORE_INFO.brandName} — {STORE_INFO.odiaName}
                  </h3>
                  <p className="text-xs text-red-400">{STORE_INFO.motto}</p>
                </div>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-slate-300">
                Visit our physical showroom at{' '}
                <strong className="text-white">{STORE_INFO.address.full}</strong> or order online
                for rapid {STORE_INFO.tradeMode.toLowerCase()} delivery across Odisha and Pan-India.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <Award className="mb-1.5 h-4 w-4 text-amber-400" />
                  <div className="font-semibold text-white">Best Price Guarantee</div>
                  <div className="text-slate-400">Retail & Wholesale Rates</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <Truck className="mb-1.5 h-4 w-4 text-cyan-400" />
                  <div className="font-semibold text-white">All India Delivery</div>
                  <div className="text-slate-400">Tracked Insured Dispatch</div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs">
              <span className="font-mono-tech text-cyan-300">
                Direct Line: {STORE_INFO.phones.join(' / ')}
              </span>
              <Link
                to="/track-order"
                className="font-semibold text-purple-300 hover:text-cyan-300"
              >
                Track Shipment →
              </Link>
            </div>
          </div>

          {/* Sample Customer Testimonials */}
          <div className="space-y-4 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-white">
                Creator & Partner Reviews
              </h2>
              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-[10px] font-medium text-slate-400">
                Sample Storefront Testimonials
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
              {SAMPLE_TESTIMONIALS.map((t) => (
                <div key={t.name} className="rounded-2xl glass-panel p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-amber-400">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star key={n} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </div>
                    <Quote className="h-4 w-4 text-purple-400/50" />
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">“{t.text}”</p>
                  <div className="mt-3 flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-white">
                      {t.name} · <span className="text-slate-400">{t.city}</span>
                    </span>
                    <span className="text-cyan-300/80">{t.tag}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* M: Newsletter */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl glass-panel-neon px-6 py-10 text-center sm:px-12">
          <div className="pointer-events-none absolute -left-20 -top-20 h-60 w-60 rounded-full bg-purple-600/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -right-20 h-60 w-60 rounded-full bg-cyan-500/20 blur-3xl" />

          <div className="relative mx-auto max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/40 bg-cyan-500/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-cyan-200">
              <Zap className="h-3.5 w-3.5" />
              BRO TECH Launch Alerts
            </span>
            <h2 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
              Get Exclusive Drops & Wholesale Price Lists
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
              Subscribe for early access to limited drone launches, flash discount codes like{' '}
              <span className="font-mono-tech text-cyan-300">NEON15</span>, and wholesale dealer
              allocations.
            </p>

            <form
              onSubmit={handleNewsletter}
              className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email for launch drops..."
                  aria-label="Newsletter email address"
                  className="w-full rounded-2xl border border-slate-700/80 bg-[#04050a]/90 py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={subscribing}
                className="neon-cta-primary inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {subscribing ? 'Joining...' : 'Join Launch List'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>
  );
}
