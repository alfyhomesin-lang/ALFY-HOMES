import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  MessageSquare,
  Ruler,
  SwatchBook,
} from 'lucide-react';
import {
  MEDIA_ASSETS,
  type PageRoute,
} from '../types';

/* ═══════════════════════════════════════════════════════════════════════════
 * 1. ABOUT ALFY HOMES PAGE
 * ═══════════════════════════════════════════════════════════════════════════ */

interface AboutPageProps {
  fabricCount: number;
  onNavigate: (route: PageRoute) => void;
  onOpenGeneralEnquiry: () => void;
}

export function AboutPage({
  fabricCount,
  onNavigate,
  onOpenGeneralEnquiry,
}: AboutPageProps) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-16 space-y-14">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pb-12 border-b border-[#D9D1C4]">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#5C5852]">
            About ALFY HOMES
          </p>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#2B2B2B] uppercase tracking-[-0.025em] leading-[1.02]">
            Curated Textiles for Calm Living.
          </h1>
          <p className="text-sm sm:text-base text-[#5C5852] leading-relaxed">
            Choosing curtain cloth or upholstery textile on a screen can make
            scale, drape, and texture hard to judge. Daylight direction, floor
            tones, and furniture proportions change how every weave feels.
          </p>
          <p className="text-sm text-[#5C5852] leading-relaxed">
            ALFY HOMES brings clear fabric specifications, guided discovery, and
            physical swatch requests together so you can shortlist for your rooms
            with confidence.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('finder')}
              className="bg-[#2B2B2B] text-[#F7F2EA] px-5 py-3 text-xs font-medium tracking-[0.06em] uppercase cursor-pointer"
            >
              Find Fabric
            </button>
            <button
              type="button"
              onClick={() => onNavigate('collection')}
              className="border border-[#2B2B2B] text-[#2B2B2B] px-5 py-3 text-xs font-medium tracking-[0.06em] uppercase hover:bg-[#F7F2EA] cursor-pointer"
            >
              Browse {fabricCount} Fabrics
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="aspect-[4/3] overflow-hidden border border-[#D9D1C4] bg-[#F7F2EA]">
            <img
              src={MEDIA_ASSETS.swatchConsultPhoto}
              alt="ALFY HOMES curated textile swatch table"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#FBF8F3] border border-[#D9D1C4] p-6 space-y-2.5">
          <Layers className="w-5 h-5 text-[#2B2B2B]" strokeWidth={1.6} />
          <h2 className="font-serif text-2xl text-[#2B2B2B]">
            Clear Textile Specs
          </h2>
          <p className="text-xs text-[#5C5852] leading-relaxed">
            Every fabric in our {fabricCount}-fabric catalogue lists GSM weight,
            roll width, Martindale abrasion resistance where tested, and light
            opacity ratings.
          </p>
        </div>

        <div className="bg-[#FBF8F3] border border-[#D9D1C4] p-6 space-y-2.5">
          <SwatchBook className="w-5 h-5 text-[#2B2B2B]" strokeWidth={1.6} />
          <h2 className="font-serif text-2xl text-[#2B2B2B]">
            Feel Before Ordering
          </h2>
          <p className="text-xs text-[#5C5852] leading-relaxed">
            Request 12 × 12 cm physical cuttings to test drape and texture beside
            your walls, flooring, and woodwork in natural daylight.
          </p>
        </div>

        <div className="bg-[#FBF8F3] border border-[#D9D1C4] p-6 space-y-2.5">
          <Ruler className="w-5 h-5 text-[#2B2B2B]" strokeWidth={1.6} />
          <h2 className="font-serif text-2xl text-[#2B2B2B]">
            Home Visit Shortlist
          </h2>
          <p className="text-xs text-[#5C5852] leading-relaxed">
            Add up to 10 fabrics to a home visit to see swatches in your own
            light and get measured during one appointment.
          </p>
        </div>
      </section>

      <section className="bg-[#F7F2EA] border border-[#D9D1C4] p-7 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
        <div className="md:col-span-8 space-y-2.5">
          <h2 className="font-serif text-3xl text-[#2B2B2B]">
            Need personal textile guidance?
          </h2>
          <p className="text-sm text-[#5C5852] leading-relaxed">
            Working with an architect, refreshing a single lounge, or planning
            an entire residence? Share your requirements directly with our team.
          </p>
        </div>
        <div className="md:col-span-4 flex flex-col sm:flex-row md:flex-col gap-3">
          <button
            type="button"
            onClick={onOpenGeneralEnquiry}
            className="inline-flex items-center justify-center gap-2 bg-[#2B2B2B] text-[#F7F2EA] px-5 py-3 text-xs font-medium cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Send General Enquiry</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('faqs')}
            className="inline-flex items-center justify-center border border-[#2B2B2B] bg-[#FBF8F3] text-[#2B2B2B] px-5 py-3 text-xs font-medium cursor-pointer"
          >
            Read Customer FAQs
          </button>
        </div>
      </section>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 2. FAQS PAGE
 * ═══════════════════════════════════════════════════════════════════════════ */

interface FaqsPageProps {
  onNavigate: (route: PageRoute) => void;
  onOpenGeneralEnquiry: () => void;
}

const FAQ_ITEMS: { category: string; q: string; a: string }[] = [
  {
    category: 'Swatches',
    q: 'How do physical fabric swatches work?',
    a: 'You can add 12 × 12 cm swatch cuttings to your cart from any fabric page or finder result and submit a postal swatch request. Our team confirms availability and any applicable cutting or courier charges before dispatch.',
  },
  {
    category: 'Fabric Specifications & Rolls',
    q: 'What is the difference between 140 cm standard width and 280–300 cm wide-width rolls?',
    a: 'Standard 140 cm rolls suit sofas, chairs, and narrow drapery panels. Wide-width 280–300 cm drapery and sheer rolls can be turned sideways (railroaded) for tall ceiling-to-floor curtains with fewer vertical joins.',
  },
  {
    category: 'Fabric Specifications & Rolls',
    q: 'How is Martindale abrasion resistance helpful for sofas and dining chairs?',
    a: 'Martindale cycles measure rub durability. Higher cycle ratings indicate stronger abrasion resistance for frequent daily seating such as family sofas and dining chairs.',
  },
  {
    category: 'Ordering',
    q: 'How does confirmation work after I submit a room-wise order?',
    a: 'Once you submit your room-wise order from the Cart, our team checks roll availability, verifies any tailoring or lining notes via your preferred contact method, and shares confirmation before dispatch.',
  },
  {
    category: 'Care & Maintenance',
    q: 'Should washed linens and velvet drapes be machine washed or dry cleaned?',
    a: 'Each product page displays specific care instructions. Many easy-care cottons, blended linens, and performance suedes support gentle cycles, while heavy cut-pile velvets, jacquards, and embroidered panels should be professionally dry-cleaned.',
  },
];

export function FaqsPage({ onNavigate, onOpenGeneralEnquiry }: FaqsPageProps) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-16 space-y-10">
      <header className="pb-6 border-b border-[#D9D1C4]">
        <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#5C5852] mb-2">
          Help &amp; Care
        </p>
        <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#2B2B2B] uppercase tracking-[-0.025em]">
          Frequently Asked Questions.
        </h1>
        <p className="mt-3 text-sm text-[#5C5852] leading-relaxed">
          Clear answers on swatch requests, roll widths, Martindale ratings,
          ordering, and fabric care.
        </p>
      </header>

      <div className="border-t border-[#D9D1C4] divide-y divide-[#D9D1C4] bg-[#FBF8F3] border-x border-b">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full px-5 sm:px-6 py-4.5 text-left flex items-center justify-between gap-4 hover:bg-[#F7F2EA] transition-colors cursor-pointer"
              >
                <div>
                  <span className="block text-[10px] font-mono tracking-[0.12em] uppercase text-[#5C5852]">
                    {item.category}
                  </span>
                  <span className="font-serif text-lg sm:text-xl text-[#2B2B2B] mt-0.5 block">
                    {item.q}
                  </span>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 shrink-0 text-[#2B2B2B]" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0 text-[#5C5852]" />
                )}
              </button>
              {isOpen && (
                <div className="px-5 sm:px-6 pb-5 text-sm text-[#5C5852] leading-relaxed border-t border-[#D9D1C4]/60 pt-3 bg-[#F7F2EA]/60">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="p-6 bg-[#F7F2EA] border border-[#D9D1C4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl text-[#2B2B2B]">
            Still deciding between fabrics?
          </h2>
          <p className="text-xs text-[#5C5852] mt-1">
            Use Find Fabric or write directly to our textile team.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('finder')}
            className="bg-[#2B2B2B] text-[#F7F2EA] px-4 py-2.5 text-xs font-medium cursor-pointer"
          >
            Find Fabric
          </button>
          <button
            type="button"
            onClick={onOpenGeneralEnquiry}
            className="border border-[#2B2B2B] bg-[#FBF8F3] text-[#2B2B2B] px-4 py-2.5 text-xs font-medium cursor-pointer"
          >
            Send Enquiry
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
 * 3. POLICIES PAGE (Shipping, Returns, Privacy, Terms)
 * ═══════════════════════════════════════════════════════════════════════════ */

interface PoliciesPageProps {
  onNavigate: (route: PageRoute) => void;
  onOpenGeneralEnquiry: () => void;
}

type PolicySectionKey = 'shipping' | 'returns' | 'privacy' | 'terms';

export function PoliciesPage({
  onNavigate,
  onOpenGeneralEnquiry,
}: PoliciesPageProps) {
  const [activeTab, setActiveTab] = useState<PolicySectionKey>('shipping');

  const TABS: { id: PolicySectionKey; label: string }[] = [
    { id: 'shipping', label: 'Shipping & Swatches' },
    { id: 'returns', label: 'Returns & Cut-Length Terms' },
    { id: 'privacy', label: 'Privacy & Data' },
    { id: 'terms', label: 'Terms of Service' },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-16 space-y-8">
      <header className="pb-6 border-b border-[#D9D1C4]">
        <p className="text-[10.5px] font-mono tracking-[0.18em] uppercase text-[#5C5852] mb-2">
          Store Policies · ALFY HOMES
        </p>
        <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#2B2B2B] uppercase tracking-[-0.025em]">
          Terms &amp; Policies.
        </h1>
      </header>

      <div className="flex flex-wrap gap-2 border-b border-[#D9D1C4] pb-4">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-4 py-2 text-xs font-medium border transition-colors cursor-pointer ${
              activeTab === t.id
                ? 'bg-[#2B2B2B] text-[#F7F2EA] border-[#2B2B2B]'
                : 'bg-[#FBF8F3] text-[#5C5852] border-[#D9D1C4] hover:border-[#2B2B2B]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <article className="bg-[#FBF8F3] border border-[#D9D1C4] p-6 sm:p-9 space-y-4 text-sm text-[#5C5852] leading-relaxed">
        {activeTab === 'shipping' && (
          <>
            <h2 className="font-serif text-2xl text-[#2B2B2B]">
              Shipping &amp; Swatch Dispatch
            </h2>
            <p>
              <strong>Physical Swatches:</strong> Requested 12 × 12 cm cloth
              cuttings are prepared and confirmed with any applicable swatch or
              courier charges before dispatch.
            </p>
            <p>
              <strong>Cut-Length Rolls:</strong> Continuous fabric metres
              allocated against room-wise orders are checked for dye-lot
              consistency and packed in protective wrapping before dispatch.
              Dispatch schedules are confirmed when your order is reviewed.
            </p>
          </>
        )}

        {activeTab === 'returns' && (
          <>
            <h2 className="font-serif text-2xl text-[#2B2B2B]">
              Returns &amp; Custom-Cut Policy
            </h2>
            <p>
              Because fabrics are cut to your project&apos;s continuous room
              yardage once allocation is confirmed, cut lengths are
              non-returnable unless a textile defect, shade mismatch against an
              approved cutting, or incorrect width or quantity is reported
              within 7 days of delivery.
            </p>
            <p>
              To avoid screen-calibration uncertainty before cutting, we
              recommend requesting a physical swatch cutting first.
            </p>
          </>
        )}

        {activeTab === 'privacy' && (
          <>
            <h2 className="font-serif text-2xl text-[#2B2B2B]">
              Privacy &amp; Customer Project Data
            </h2>
            <p>
              Contact details, delivery addresses, and visit selections submitted
              through ALFY HOMES are stored securely to fulfil home visits and
              room-wise orders when booked or signed in with Google.
            </p>
            <p>
              We do not sell or share customer details with third-party
              marketers. Authorised staff view enquiry records solely for order
              and customer support delivery.
            </p>
          </>
        )}

        {activeTab === 'terms' && (
          <>
            <h2 className="font-serif text-2xl text-[#2B2B2B]">
              Terms of Service
            </h2>
            <p>
              Catalogue prices are listed per linear metre in INR where
              available. Stitching, curtain hardware, and lining are quoted
              separately upon request. Minor dye-lot variation between natural
              linen or dyed cotton batches is a characteristic of woven
              furnishing cloth.
            </p>
          </>
        )}
      </article>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={() => onNavigate('finder')}
          className="text-xs font-medium text-[#2B2B2B] underline underline-offset-4 cursor-pointer"
        >
          Find Fabric &rarr;
        </button>
        <button
          type="button"
          onClick={onOpenGeneralEnquiry}
          className="border border-[#D9D1C4] bg-[#FBF8F3] px-4 py-2 text-xs text-[#2B2B2B] hover:border-[#2B2B2B] cursor-pointer"
        >
          Send Enquiry
        </button>
      </div>
    </div>
  );
}

