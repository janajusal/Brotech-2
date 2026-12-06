import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Box,
  Headphones,
  Play,
  ShieldCheck,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import { Link } from 'react-router';
import { STORE_INFO } from '@shared/constants/store';

interface HeroSectionProps {
  headlineTop?: string;
  headlineAccent?: string;
  subheadline?: string;
  liveCounts: {
    totalProducts: number;
    totalCategories: number;
    totalBrands: number;
  };
}

function AnimatedCounter({ target, suffix = '' }: { target: number; suffix?: string }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const duration = 900;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setVal(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return (
    <span>
      {val.toLocaleString('en-IN')}
      {suffix}
    </span>
  );
}

const HERO_SCENES = [
  {
    id: 'drone',
    image: '/images/hero/hero-drones.jpg',
    badge: 'FLAGSHIP · 8K AERIAL FLEET',
    title: 'ApexAir X1 Carbon Drone',
    href: '/product/apexair-x1-carbon-cinedrone-8k',
  },
  {
    id: 'rc',
    image: '/images/hero/hero-rc-cars.jpg',
    badge: '4WD · 85 KM/H BRUSHLESS',
    title: 'Hyperion 6S Brushless RC',
    href: '/product/hyperion-4wd-brushless-rc-buggy-6s',
  },
];

export function HeroSection({
  headlineTop = 'THE FUTURE',
  headlineAccent = 'IS HERE',
  subheadline = 'Smarter. Faster. Stronger.',
  liveCounts,
}: HeroSectionProps) {
  const [sceneIdx, setSceneIdx] = useState(0);
  const [videoOpen, setVideoOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setSceneIdx((prev) => (prev + 1) % HERO_SCENES.length);
    }, 6500);
    return () => clearInterval(timer);
  }, []);

  const activeScene = HERO_SCENES[sceneIdx];

  return (
    <section className="relative overflow-hidden border-b border-purple-500/25 bg-[#04050a]">
      {/* Full-bleed Photorealistic Hero Background Scene */}
      <div className="pointer-events-none absolute inset-0">
        <AnimatePresence mode="wait">
          <motion.img
            key={activeScene.image}
            src={activeScene.image}
            alt={activeScene.title}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 0.92, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9 }}
            className="h-full w-full object-cover object-center"
          />
        </AnimatePresence>
        {/* Dark Neon Elite atmospheric gradient vignette */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#04050a]/95 via-[#070914]/70 to-[#090d1f]/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#04050a] via-transparent to-[#04050a]/55" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_35%,rgba(147,51,234,0.28),transparent_50%),radial-gradient(circle_at_60%_70%,rgba(6,182,212,0.18),transparent_48%)]" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:pb-20 lg:pt-16">
        <div className="grid min-h-[430px] items-center gap-8 lg:grid-cols-12">
          {/* Left Hero Typography */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-purple-500/45 bg-[#090d1e]/75 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-200 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-purple-300" />
              Dark Neon Elite · Flagship Edition
            </div>

            <h1 className="mt-5 font-orbit text-4xl font-black uppercase italic leading-[1.02] tracking-tight text-white sm:text-6xl lg:text-[68px]">
              <span className="block drop-shadow-[0_4px_24px_rgba(0,0,0,0.8)]">
                {headlineTop}
              </span>
              <span className="hero-gradient-text block drop-shadow-[0_0_28px_rgba(168,85,247,0.5)]">
                {headlineAccent}
              </span>
            </h1>

            <p className="mt-4 font-display text-lg font-medium tracking-wide text-slate-100 sm:text-2xl">
              {subheadline}
            </p>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-200/90 sm:text-base">
              Curated flagship Aerial Drones, 8K & Action Cameras, Brushless RC Hypercars, 3-Axis
              Gimbals, M3 Max Gear & Smart Gadgets —{' '}
              <span className="font-semibold text-cyan-300">{STORE_INFO.tradeMode}</span> dispatch
              across Odisha & Pan-India.
            </p>

            {/* Primary Actions */}
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Link
                to="/catalog"
                className="neon-cta-primary inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-sm font-bold text-white"
              >
                Shop Now <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                to="/catalog?offer=limited"
                className="inline-flex items-center gap-2 rounded-full border border-purple-400/50 bg-[#080c1a]/80 px-6 py-3.5 text-sm font-semibold text-slate-100 backdrop-blur-md transition hover:border-cyan-400 hover:text-cyan-200"
              >
                Flash Drops
              </Link>

              <button
                type="button"
                onClick={() => setVideoOpen(true)}
                className="inline-flex items-center gap-3 rounded-full border border-cyan-400/45 bg-[#080d1c]/85 py-2 pl-2 pr-5 text-xs font-semibold text-white backdrop-blur-md transition hover:border-cyan-300 hover:shadow-[0_0_24px_rgba(34,211,238,0.4)]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-tr from-purple-600 to-cyan-400">
                  <Play className="ml-0.5 h-3.5 w-3.5 fill-white text-white" />
                </span>
                Watch Video
              </button>
            </div>

            {/* Authentic Store Trust Row */}
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-cyan-400" />
                Genuine Products
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Award className="h-4 w-4 text-purple-400" />
                Best Price Guarantee
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-blue-400" />
                Pan-India Delivery
              </span>
            </div>
          </motion.div>

          {/* Right Scene Callout + Slide Switcher */}
          <div className="relative flex flex-col items-end justify-end self-end lg:col-span-5">
            <Link
              to={activeScene.href}
              className="glass-panel-neon group inline-flex items-center gap-3 rounded-2xl px-4 py-3 text-left transition hover:border-cyan-400"
            >
              <div>
                <div className="font-mono-tech text-[10px] font-bold text-cyan-300">
                  {activeScene.badge}
                </div>
                <div className="font-display text-sm font-bold text-white group-hover:text-cyan-200">
                  {activeScene.title}
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-purple-300 transition-transform group-hover:translate-x-1" />
            </Link>

            <div className="mt-3 flex items-center gap-2">
              {HERO_SCENES.map((sc, idx) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setSceneIdx(idx)}
                  aria-label={`View ${sc.title}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === sceneIdx
                      ? 'w-8 bg-gradient-to-r from-purple-500 to-cyan-400'
                      : 'w-2.5 bg-slate-600 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* D. Floating Statistics Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-10 rounded-3xl glass-panel-neon p-4 sm:p-6"
        >
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:divide-x lg:divide-slate-800/80">
            <div className="flex items-center gap-3.5 lg:px-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-purple-600/20 text-purple-300 ring-1 ring-purple-500/40">
                <Box className="h-5 w-5" />
              </div>
              <div>
                <div className="font-orbit text-xl font-bold text-white sm:text-2xl">
                  <AnimatedCounter target={liveCounts.totalProducts} suffix="+" />
                </div>
                <div className="text-xs text-slate-300">Curated Flagship Models</div>
                <div className="text-[10px] text-cyan-300/80">Live PostgreSQL Catalog</div>
              </div>
            </div>

            <div className="flex items-center gap-3.5 lg:px-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-600/20 text-blue-300 ring-1 ring-blue-500/40">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <div className="font-orbit text-xl font-bold text-white sm:text-2xl">
                  <AnimatedCounter target={liveCounts.totalBrands} suffix="+" />
                </div>
                <div className="text-xs text-slate-300">Premium Hardware Brands</div>
                <div className="text-[10px] text-cyan-300/80">Active Storefront Roster</div>
              </div>
            </div>

            <div className="flex items-center gap-3.5 lg:px-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/40">
                <Truck className="h-5 w-5" />
              </div>
              <div>
                <div className="font-orbit text-lg font-bold text-white sm:text-xl">
                  Pan-India
                </div>
                <div className="text-xs text-slate-300">Odisha & Nationwide Dispatch</div>
                <div className="text-[10px] text-emerald-300/85">Verified Store Coverage</div>
              </div>
            </div>

            <div className="flex items-center gap-3.5 lg:px-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-500/20 text-red-300 ring-1 ring-red-500/40">
                <Headphones className="h-5 w-5" />
              </div>
              <div>
                <div className="font-orbit text-lg font-bold text-white sm:text-xl">
                  Direct Desk
                </div>
                <div className="text-xs text-slate-300">Retail & Wholesale Support</div>
                <div className="text-[10px] text-slate-400">
                  M. {STORE_INFO.phones[0]} · Demo SLA: 24×7
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Watch Video Showcase Modal */}
      <AnimatePresence>
        {videoOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setVideoOpen(false)}
              className="fixed inset-0 bg-black/85 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="relative z-10 w-full max-w-3xl overflow-hidden rounded-3xl glass-panel-neon p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <span className="font-mono-tech text-[11px] uppercase tracking-widest text-cyan-300">
                    BRO TECH Hardware Showcase
                  </span>
                  <h3 className="font-display text-xl font-bold text-white">
                    Flagship Aerial Drone & Brushless RC Showcase
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setVideoOpen(false)}
                  aria-label="Close video showcase"
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="relative aspect-video overflow-hidden rounded-2xl border border-purple-500/30 bg-[#04050a]">
                <motion.img
                  src={activeScene.image}
                  alt={activeScene.title}
                  animate={{ scale: [1, 1.07, 1] }}
                  transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
                  className="h-full w-full object-cover"
                />
                <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-950/85 px-4 py-2.5 text-xs backdrop-blur-md">
                  <div className="font-mono-tech text-cyan-300">
                    {activeScene.badge} · {activeScene.title}
                  </div>
                  <Link
                    to={activeScene.href}
                    onClick={() => setVideoOpen(false)}
                    className="font-semibold text-purple-300 hover:text-white"
                  >
                    Inspect Full Specs →
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
