import { Link } from 'react-router';

interface BrandLogoProps {
  compact?: boolean;
  showTagline?: boolean;
}

export function BrandLogo({ compact = false, showTagline = true }: BrandLogoProps) {
  return (
    <Link to="/" className="group inline-flex items-center gap-3 focus:outline-none">
      {/* Authentic supplied BRO TECH circular badge inside neon optical ring */}
      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full p-[2px] bg-gradient-to-tr from-red-500 via-purple-500 to-cyan-400 shadow-[0_0_20px_rgba(147,51,234,0.45)] transition-transform duration-300 group-hover:scale-105">
        <img
          src="/images/bro-tech-logo.jpg"
          alt="BRO TECH Jaleswar Official Emblem"
          className="h-full w-full rounded-full object-cover bg-[#05070e]"
        />
      </div>

      {!compact && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5 whitespace-nowrap font-orbit text-lg font-black tracking-wider sm:text-xl">
            <span className="text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.2)]">
              BR
              <span className="relative inline-block">
                O
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[-2px] top-1/2 h-[2.5px] w-[125%] -translate-y-1/2 -rotate-35 rounded-full bg-red-500 shadow-[0_0_8px_#ef4444]"
                />
              </span>
            </span>
            <span className="text-red-500 drop-shadow-[0_0_10px_rgba(239,68,68,0.45)]">
              TECH
            </span>
          </div>
          {showTagline && (
            <span className="mt-1 hidden text-[9px] font-semibold uppercase tracking-[0.22em] text-cyan-300/80 sm:block">
              Technology · Innovation · Discovery
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
