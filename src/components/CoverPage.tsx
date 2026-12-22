import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { MEDIA_ASSETS } from '../types';
import { BrandLogo } from './BrandLogo';

interface CoverPageProps {
  onEnterStore: () => void;
  onOpenAccount: () => void;
}

const EASY_PROMISES = [
  {
    num: '01',
    title: 'Pick the right cloth',
    text: 'Explore handpicked curtain and sofa fabrics, or let our quick quiz narrow it down.',
  },
  {
    num: '02',
    title: 'Brought to your door',
    text: 'Try free sample cuttings in your own light first, then get your order delivered home.',
  },
  {
    num: '03',
    title: 'Measured & fitted free',
    text: 'Our team visits to take exact measurements and installs everything at no extra cost.',
  },
];

export function CoverPage({
  onEnterStore,
  onOpenAccount,
}: CoverPageProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#000000] text-[#FFFFFF] flex flex-col justify-between">
      {/* Slow-zooming photographic background */}
      <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
        {!imgFailed ? (
          <img
            src={MEDIA_ASSETS.coverPhoto}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover animate-cover-zoom"
          />
        ) : (
          <div className="w-full h-full bg-[#111111]" />
        )}
        {/* Measured monochrome scrim for crisp logo & text legibility */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/45 to-black/88" />
      </div>

      {/* Top location note */}
      <div className="relative z-10 max-w-7xl w-full mx-auto px-5 sm:px-8 pt-6 sm:pt-8 flex items-center justify-between text-xs tracking-[0.08em] text-white/80">
        <span>Mumbai · Furnishing Fabrics</span>
        <button
          type="button"
          onClick={onEnterStore}
          className="text-white/90 hover:text-white underline underline-offset-4 cursor-pointer whitespace-nowrap"
        >
          Skip to store
        </button>
      </div>

      {/* Central large logo & simple inspirational headline */}
      <main className="relative z-10 max-w-4xl mx-auto px-5 sm:px-8 py-8 sm:py-10 flex flex-col items-center text-center">
        <div className="mb-6 sm:mb-8 h-52 sm:h-64 md:h-72 flex items-center justify-center">
          <BrandLogo
            tone="light"
            className="h-full w-auto drop-shadow-[0_4px_24px_rgba(0,0,0,0.72)]"
          />
        </div>

        <h1 className="font-display font-extrabold text-[clamp(2.2rem,4.8vw,4rem)] leading-[0.98] tracking-[-0.03em] text-[#FFFFFF] uppercase max-w-2xl">
          Beautiful Rooms Begin{' '}
          <span className="font-editorial-serif italic font-normal text-white/85 lowercase block sm:inline">
            with the right fabric.
          </span>
        </h1>

        <p className="mt-4 font-editorial-serif text-base sm:text-lg text-white/85 max-w-lg leading-relaxed">
          Bring store at your home — selected cloths, cut swatches, and precision measurement at zero fee.
        </p>

        <div className="mt-7 sm:mt-9 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={onEnterStore}
            className="inline-flex items-center justify-center gap-3 bg-[#111111] hover:bg-black text-[#FFFFFF] border border-white/30 px-8 py-4 text-[11px] font-semibold tracking-[0.16em] uppercase transition-colors duration-150 cursor-pointer whitespace-nowrap min-h-[50px]"
          >
            <span>Step inside the store</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            className="inline-flex items-center justify-center bg-[#FFFFFF] hover:bg-[#F6F5F2] text-[#111111] border border-[#111111] px-6 py-4 text-[11px] font-semibold tracking-[0.14em] uppercase transition-colors duration-150 cursor-pointer whitespace-nowrap min-h-[50px]"
          >
            Sign in or create account
          </button>
        </div>
      </main>

      {/* Simple 3-part promise strip */}
      <section
        aria-label="Our promise"
        className="relative z-10 w-full border-t border-white/15 bg-black/75 backdrop-blur-sm"
      >
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-5 sm:py-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-8">
            {EASY_PROMISES.map((step) => (
              <div
                key={step.num}
                className="flex items-start gap-3 text-left"
              >
                <span className="font-mono text-[11px] tabular-nums text-[#A7957E] mt-1 shrink-0">
                  {step.num}
                </span>
                <div>
                  <h2 className="font-display font-bold text-sm uppercase tracking-[0.04em] text-[#FFFFFF]">
                    {step.title}
                  </h2>
                  <p className="mt-1 text-xs text-white/75 leading-relaxed">
                    {step.text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
