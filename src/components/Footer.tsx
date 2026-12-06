import { MapPin, Phone, Mail, ShieldCheck, Truck, Award } from 'lucide-react';
import { Link } from 'react-router';
import { STORE_INFO } from '@shared/constants/store';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  return (
    <footer
      id="footer-contact"
      className="relative border-t border-purple-500/25 bg-[#04050a] pt-14 text-slate-300"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/60 to-transparent" />

      <div className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column with Original Circular Store Badge */}
          <div className="space-y-4">
            <BrandLogo />
            <p className="text-xs leading-relaxed text-slate-400">
              <strong className="text-slate-200">
                {STORE_INFO.brandName} ({STORE_INFO.odiaName})
              </strong>{' '}
              — {STORE_INFO.motto}. Your trusted {STORE_INFO.tradeMode.toLowerCase()} destination
              for flagship Drones, Cameras, RC Cars, Gimbals, M3 Max hubs & Smart Gadgets.
            </p>
            <div className="inline-flex items-center gap-2 rounded-xl border border-purple-500/30 bg-purple-950/25 px-3 py-2 text-[11px] text-purple-200">
              <ShieldCheck className="h-4 w-4 text-cyan-300" />
              <span>Deferred Checkout Mode · Secure & Transparent</span>
            </div>
          </div>

          {/* Store Location & Contact (from official supplied badge) */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
              Flagship Storefront
            </h3>
            <ul className="space-y-2.5 text-xs text-slate-400">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{STORE_INFO.address.full}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-cyan-400" />
                <span>
                  M. {STORE_INFO.phones[0]}, {STORE_INFO.phones[1]}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-purple-400" />
                <span>{STORE_INFO.email}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Truck className="h-4 w-4 shrink-0 text-blue-400" />
                <span>{STORE_INFO.deliveryCoverage}</span>
              </li>
            </ul>
          </div>

          {/* Explore Catalog */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
              Hardware Categories
            </h3>
            <ul className="grid grid-cols-2 gap-2 text-xs text-slate-400">
              <li>
                <Link to="/catalog?category=drones" className="hover:text-cyan-300">
                  Aerial Drones
                </Link>
              </li>
              <li>
                <Link to="/catalog?category=cameras" className="hover:text-cyan-300">
                  8K & Solar Cams
                </Link>
              </li>
              <li>
                <Link to="/catalog?category=rc-cars" className="hover:text-cyan-300">
                  Brushless RC
                </Link>
              </li>
              <li>
                <Link to="/catalog?category=gadgets" className="hover:text-cyan-300">
                  Smart Gadgets
                </Link>
              </li>
              <li>
                <Link to="/catalog?category=gimbals" className="hover:text-cyan-300">
                  3-Axis Gimbals
                </Link>
              </li>
              <li>
                <Link to="/catalog?category=m3-max" className="hover:text-cyan-300">
                  M3 Max Gear
                </Link>
              </li>
              <li>
                <Link to="/catalog?category=games" className="hover:text-cyan-300">
                  Gaming Hardware
                </Link>
              </li>
              <li>
                <Link to="/catalog?category=massagers" className="hover:text-cyan-300">
                  Recovery Guns
                </Link>
              </li>
            </ul>
          </div>

          {/* Platform & Customer Care */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold uppercase tracking-wider text-white">
              Platform & Support
            </h3>
            <ul className="space-y-2 text-xs text-slate-400">
              <li>
                <Link to="/catalog" className="hover:text-cyan-300">
                  Full Catalog & Filters
                </Link>
              </li>
              <li>
                <Link to="/compare" className="hover:text-cyan-300">
                  Hardware Spec Comparator
                </Link>
              </li>
              <li>
                <Link to="/track-order" className="hover:text-cyan-300">
                  Track Order Status
                </Link>
              </li>
              <li>
                <Link to="/account" className="hover:text-cyan-300">
                  Customer Account & Wishlist
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-purple-300">
                  Administrator Console
                </Link>
              </li>
            </ul>
            <div className="flex items-center gap-2 pt-2 text-[11px] text-slate-400">
              <Award className="h-4 w-4 text-amber-400" />
              <span>Best Price Guarantee · Retail & Wholesale</span>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>
            © {new Date().getFullYear()} BRO TECH (Jaleswar, Odisha). Dark Neon Elite Platform.
          </p>
          <p>
            Cloudflare Pages · Neon Serverless PostgreSQL · Deferred Payment Architecture
          </p>
        </div>
      </div>
    </footer>
  );
}
