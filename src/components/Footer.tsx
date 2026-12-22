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
      className={`border-t border-[#262626] bg-[#111111] text-[#FFFFFF] pb-20 lg:pb-12 ${
        flushTop ? 'mt-0' : 'mt-16'
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 md:py-20">
        {/* Top Architectural Band: Brand Statement & Working Newsletter */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pb-14 border-b border-white/15">
          <div className="lg:col-span-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6">
              <BrandLogo
                tone="light"
                variant="full"
                alt="ALFY HOMES"
                className="h-24 sm:h-28 w-auto shrink-0 self-start"
              />
              <div>
                <p className="text-[11px] font-mono tracking-[0.22em] uppercase text-[#A7957E]">
                  BRING STORE AT YOUR HOME.
                </p>
                <p className="font-editorial-serif italic text-base sm:text-lg text-white/80 max-w-md leading-relaxed mt-2">
                  Specialised furnishing fabrics for considered interiors — delivered with complimentary home swatches and measured precision.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 lg:pl-10 flex flex-col justify-center">
            <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#A7957E] mb-2">
              Studio Dispatch &amp; Seasonal Archive
            </p>
            <p className="text-sm text-white/80 mb-4 max-w-md">
              Receive seasonal loom releases, wide-width sheer arrivals, and textile care notes directly from our studio.
            </p>

            {subscribedCode ? (
              <div className="inline-flex items-center gap-2.5 border border-white/25 bg-white/5 px-4 py-3 text-xs text-white">
                <Check className="w-4 h-4 text-[#A7957E]" />
                <span>
                  Subscribed to the ALFY HOMES Studio Journal · Ref{' '}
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
                  className="flex-1 bg-transparent border border-white/30 px-4 py-3 text-xs text-white placeholder:text-white/45 outline-none focus:border-white"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 bg-white text-[#111111] hover:bg-[#F6F5F2] disabled:opacity-50 px-6 py-3 text-[11px] font-semibold tracking-[0.14em] uppercase cursor-pointer shrink-0 transition-colors"
                >
                  <span>{submitting ? 'Subscribing...' : 'Subscribe'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
            {error && (
              <p className="mt-2 text-xs text-[#E8A59E]" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>

        {/* 5-Column Architectural Grid */}
        <div className="py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-9 text-sm">
          {/* 1. Brand Identity */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-white/50">
              Showroom &amp; Studio
            </h3>
            <p className="text-white/85 leading-relaxed max-w-xs">
              Kala Ghoda &amp; Lower Parel, Mumbai
              <br />
              Mon – Sat · 10:30 am – 7:00 pm
            </p>
            <p className="text-xs text-white/55">
              Complimentary at-home swatch &amp; measurement service across Mumbai, Navi Mumbai &amp; Thane PIN codes.
            </p>
          </div>

          {/* 2. Navigation */}
          <div className="lg:col-span-2">
            <h3 className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-white/50 mb-4">
              Navigation
            </h3>
            <ul className="space-y-2.5 text-white/85">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('collection')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Shop {fabricCount} Fabrics
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('collections')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Collections
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('finder')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Fabric Finder
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('for-your-home')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  For Your Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('calculator')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Metre Calculator
                </button>
              </li>
            </ul>
          </div>

          {/* 3. Customer Support */}
          <div className="lg:col-span-2">
            <h3 className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-white/50 mb-4">
              Customer Support
            </h3>
            <ul className="space-y-2.5 text-white/85">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('booking')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Book Consultancy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('cart')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Room Project Bag
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('wishlist')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Saved Shortlist
                </button>
              </li>
              {onOpenGeneralEnquiry && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenGeneralEnquiry}
                    className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                  >
                    Contact Studio Desk
                  </button>
                </li>
              )}
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('account')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Customer Account
                </button>
              </li>
            </ul>
          </div>

          {/* 4. Policies */}
          <div className="lg:col-span-2">
            <h3 className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-white/50 mb-4">
              Policies
            </h3>
            <ul className="space-y-2.5 text-white/85">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('about')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  About ALFY HOMES
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('faqs')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  FAQs &amp; Care
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('policies')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Shipping &amp; Returns
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('staff')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  Staff Operations
                </button>
              </li>
            </ul>
          </div>

          {/* 5. Social & Editorial */}
          <div className="lg:col-span-2">
            <h3 className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-white/50 mb-4">
              Connect
            </h3>
            <ul className="space-y-2.5 text-white/85">
              <li>
                <a
                  href="https://instagram.com"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white hover:underline underline-offset-4"
                >
                  Instagram
                </a>
              </li>
              <li>
                <a
                  href="https://pinterest.com"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white hover:underline underline-offset-4"
                >
                  Pinterest
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('booking')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer text-left"
                >
                  WhatsApp Concierge
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Legal Line */}
        <div className="pt-6 border-t border-white/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-white/50">
          <p>© {new Date().getFullYear()} ALFY HOMES Mumbai. All rights reserved.</p>
          <p>
            Screen shade swatches are illustrative — request complimentary physical cuttings or book an at-home consultation prior to cutting.
          </p>
        </div>
      </div>
    </footer>
  );
}
