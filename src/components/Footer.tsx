import { useState, type FormEvent } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { submitNewsletterSubscription } from '../lib/firestoreService';
import type { PageRoute } from '../types';
import { BrandLogo } from './BrandLogo';

interface FooterProps {
  fabricCount?: number;
  onNavigate: (route: PageRoute) => void;
  onOpenGeneralEnquiry?: () => void;
  flushTop?: boolean;
}

export function Footer({
  fabricCount = 70,
  onNavigate,
  onOpenGeneralEnquiry,
  flushTop = false,
}: FooterProps) {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [subscribedCode, setSubscribedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const cleaned = email.trim();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitNewsletterSubscription(cleaned);
      setSubscribedCode(res.requestCode);
      setEmail('');
    } catch {
      setError('Unable to subscribe right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer
      data-editorial-dark="true"
      className={`border-t border-[#B08D57]/60 bg-[#2B2B2B] text-[#F7F2EA] pb-20 lg:pb-12 ${
        flushTop ? 'mt-0' : 'mt-16'
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 md:py-20">
        {/* Top Architectural Band: Brand Statement & Working Newsletter */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-14 border-b border-[#F7F2EA]/15">
          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6">
              <BrandLogo
                tone="light"
                variant="full"
                alt="ALFY HOMES"
                className="h-24 sm:h-28 w-auto shrink-0 self-start"
              />
              <div>
                <p className="text-[11px] font-mono tracking-[0.22em] uppercase text-[#DDE2D5] pb-1 border-b border-[#B08D57]/60 inline-block">
                  CURATED FURNISHING TEXTILES
                </p>
                <p className="font-editorial-serif italic text-base sm:text-lg text-[#F7F2EA]/85 max-w-md leading-relaxed mt-3">
                  Furnishing fabrics for curtains, sheers, and upholstery — explore finishes, save by room, and order cuttings before committing.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 lg:pl-10 flex flex-col justify-center">
            <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#DDE2D5] mb-2">
              Seasonal Updates
            </p>
            <p className="text-sm text-[#F7F2EA]/85 mb-4 max-w-md">
              Receive updates when new weaves, wide-width sheers, and upholstery cloths arrive.
            </p>

            {subscribedCode ? (
              <div className="inline-flex items-center gap-2.5 border border-[#B08D57]/60 bg-[#F7F2EA]/10 px-4 py-3 text-xs text-[#F7F2EA]">
                <Check className="w-4 h-4 text-[#DDE2D5]" />
                <span>
                  Subscribed to ALFY HOMES updates · Ref{' '}
                  <span className="font-mono">{subscribedCode}</span>
                </span>
              </div>
            ) : (
              <form
                onSubmit={handleSubscribe}
                noValidate
                className="flex flex-col sm:flex-row gap-2 max-w-lg"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  aria-label="Newsletter email address"
                  className="flex-1 bg-[#F7F2EA]/10 border border-[#F7F2EA]/30 px-4 py-3 text-xs text-[#F7F2EA] placeholder:text-[#F7F2EA]/55 outline-none focus:border-[#B08D57]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] disabled:opacity-50 px-6 py-3 text-[11px] font-semibold tracking-[0.14em] uppercase cursor-pointer shrink-0 transition-colors"
                >
                  <span>{submitting ? 'Subscribing...' : 'Subscribe'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
            {error && (
              <p className="mt-2 text-xs text-[#F2B8B5]" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>

        {/* Clean Architectural Link Columns */}
        <div className="py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-9 text-sm">
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-[#C9C2B6]">
              ALFY HOMES
            </h3>
            <p className="text-[#F7F2EA]/80 leading-relaxed max-w-xs text-xs">
              Compare weaves, colours, and finishes online, save options room by room, and request physical swatch cuttings when needed.
            </p>
          </div>

          <div className="lg:col-span-2">
            <h3 className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-[#C9C2B6] mb-4">
              Explore
            </h3>
            <ul className="space-y-2.5 text-[#F7F2EA]/90">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('finder')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  Find Fabric
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('collection')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  Browse ({fabricCount})
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('wishlist')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  My Rooms
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('booking')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  Book consultancy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('cart')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  Cart
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('calculator')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  Metre Calculator
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('cover')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  3D Opening Cover
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-[#C9C2B6] mb-4">
              Customer Help
            </h3>
            <ul className="space-y-2.5 text-[#F7F2EA]/90">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('account')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  Account
                </button>
              </li>
              {onOpenGeneralEnquiry && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenGeneralEnquiry}
                    className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                  >
                    General Enquiry
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  About ALFY HOMES
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('faqs')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  FAQs &amp; Care
                </button>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h3 className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-[#C9C2B6] mb-4">
              Policies &amp; Access
            </h3>
            <ul className="space-y-2.5 text-[#F7F2EA]/90">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('policies')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  Terms &amp; Policies
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('staff')}
                  className="hover:text-[#FFFFFF] hover:underline decoration-[#B08D57] underline-offset-4 cursor-pointer text-left"
                >
                  Staff Operations
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Line */}
        <div className="pt-6 border-t border-[#F7F2EA]/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#C9C2B6]">
          <p>© {new Date().getFullYear()} ALFY HOMES. All rights reserved.</p>
          <p>
            Screen colours may vary slightly by display — request a swatch cutting before ordering full yardage.
          </p>
        </div>
      </div>
    </footer>
  );
}
