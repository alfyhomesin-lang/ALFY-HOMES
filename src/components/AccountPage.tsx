import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Calendar,
  LogOut,
  Package,
} from 'lucide-react';
import { formatINR } from '../data/fabrics';
import { CURTAIN_ESTIMATE_DISCLAIMER } from '../lib/calculator';
import {
  LINING_CHOICE_LABELS,
  buildLiningBreakdown,
  canEditOrderLining,
  isLiningEligibleItem,
  isLiningOptionAvailable,
  normalizeLiningChoice,
} from '../lib/lining';
import type {
  ConsultancyBooking,
  CurtainLiningChoice,
  Fabric,
  FabricOrder,
  LiningConfig,
  PageRoute,
} from '../types';

const LINING_CHOICES: CurtainLiningChoice[] = [
  'none',
  'semi-blackout',
  'blackout-100',
];

interface AccountPageProps {
  firebaseUser: User | null;
  authError?: string | null;
  cartCount: number;
  visitCount?: number;
  allFabrics?: Fabric[];
  liningConfig?: LiningConfig;
  customerConsultancies: ConsultancyBooking[];
  customerOrders: FabricOrder[];
  onUpdateOrderLining?: (
    order: FabricOrder,
    matcher: { roomName?: string; fabricId: string; variantName?: string },
    patch: { liningChoice: CurtainLiningChoice }
  ) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onNavigate: (route: PageRoute) => void;
}

export function AccountPage({
  firebaseUser,
  authError,
  cartCount,
  visitCount = 0,
  allFabrics = [],
  liningConfig,
  customerConsultancies,
  customerOrders,
  onUpdateOrderLining,
  onGoogleSignIn,
  onGoogleSignOut,
  onNavigate,
}: AccountPageProps) {
  const [accountSection, setAccountSection] = useState<
    'orders' | 'consultations'
  >('orders');
  const [liningBusyKey, setLiningBusyKey] = useState<string | null>(null);
  const [liningFeedback, setLiningFeedback] = useState<{
    orderId: string;
    tone: 'error' | 'success';
    text: string;
  } | null>(null);

  if (firebaseUser) {
    const displayName = firebaseUser.displayName || 'Guest';
    const firstName = displayName.trim().split(/\s+/)[0];

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-12">
        <div className="pb-6 border-b border-[#B08D57]/55 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-[#5C5852] mb-1.5">
              Signed in with Google
            </p>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#2B2B2B] uppercase tracking-[-0.025em]">
              Hello, {firstName}.
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              void onGoogleSignOut();
            }}
            className="inline-flex items-center gap-2 border border-[#D9D1C4] hover:border-[#000000] bg-[#FBF8F3] px-4 py-2 text-xs font-medium text-[#2B2B2B] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>

        {/* Account summary */}
        <dl className="py-5 border-b border-[#D9D1C4] grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm">
          <div>
            <dt className="text-xs text-[#5C5852]">Full name</dt>
            <dd className="mt-1 text-[#2B2B2B] font-medium">{displayName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#5C5852]">Email</dt>
            <dd className="mt-1 font-mono text-[#2B2B2B] break-all">
              {firebaseUser.email || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#5C5852]">Project summary</dt>
            <dd className="mt-1 text-[#2B2B2B]">
              {cartCount} cart item{cartCount === 1 ? '' : 's'} ·{' '}
              {visitCount} selected for visit
            </dd>
          </div>
        </dl>

        {/* Quick actions */}
        <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('finder')}
            className="p-5 bg-[#FBF8F3] border border-[#D9D1C4] hover:border-[#000000] text-left cursor-pointer transition-colors"
          >
            <p className="font-serif text-xl text-[#2B2B2B]">Find Fabric</p>
            <p className="mt-1 text-xs text-[#5C5852]">
              Filter by use, material, pattern, and colour
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#2B2B2B]">
              Start finder <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('collection')}
            className="p-5 bg-[#FBF8F3] border border-[#D9D1C4] hover:border-[#000000] text-left cursor-pointer transition-colors"
          >
            <p className="font-serif text-xl text-[#2B2B2B]">Browse Fabrics</p>
            <p className="mt-1 text-xs text-[#5C5852]">
              Explore curtain, sheer, and upholstery fabrics
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#2B2B2B]">
              Open catalogue <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('cart')}
            className="p-5 bg-[#FBF8F3] border border-[#D9D1C4] hover:border-[#000000] text-left cursor-pointer transition-colors"
          >
            <p className="font-serif text-xl text-[#2B2B2B]">Cart</p>
            <p className="mt-1 text-xs text-[#5C5852] font-mono tabular-nums">
              {cartCount} item{cartCount === 1 ? '' : 's'} organized by room
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#2B2B2B]">
              Open cart <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>

        {/* Account Sub-Navigation */}
        <div className="mt-10 border-b border-[#D9D1C4] flex flex-wrap gap-6">
          <button
            type="button"
            onClick={() => setAccountSection('orders')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              accountSection === 'orders'
                ? 'border-[#000000] text-[#2B2B2B]'
                : 'border-transparent text-[#5C5852] hover:text-[#2B2B2B]'
            }`}
          >
            Order History ({customerOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setAccountSection('consultations')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              accountSection === 'consultations'
                ? 'border-[#000000] text-[#2B2B2B]'
                : 'border-transparent text-[#5C5852] hover:text-[#2B2B2B]'
            }`}
          >
            Home Visits ({customerConsultancies.length})
          </button>
        </div>

        {/* Section 1: Room-Wise Order History */}
        {accountSection === 'orders' && (
          <div className="mt-6 space-y-4">
            {customerOrders.length === 0 ? (
              <div className="p-8 bg-[#FBF8F3] border border-[#D9D1C4] text-center space-y-3">
                <Package className="w-6 h-6 mx-auto text-[#5C5852]" />
                <p className="font-serif text-xl text-[#2B2B2B]">
                  No fabric orders placed yet
                </p>
                <p className="text-xs text-[#5C5852]">
                  When you submit an order from your cart, it will appear here
                  grouped by room.
                </p>
              </div>
            ) : (
              customerOrders.map((ord) => {
                const editableLining = canEditOrderLining(ord.status);
                const feedbackForOrder =
                  liningFeedback?.orderId === ord.id ? liningFeedback : null;
                return (
                <article
                  key={ord.id}
                  className="bg-[#FBF8F3] border border-[#D9D1C4] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#D9D1C4]">
                    <div>
                      <p className="text-[11px] font-mono text-[#5C5852]">
                        {ord.orderCode} · Placed{' '}
                        {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                      <h2 className="font-serif text-xl text-[#2B2B2B] mt-0.5">
                        {ord.roomsSummary.length} Room
                        {ord.roomsSummary.length === 1 ? '' : 's'}
                        {ord.subtotal > 0 ? ` · ${formatINR(ord.subtotal)}` : ''}
                      </h2>
                    </div>
                    <span className="px-2.5 py-1 text-[11px] font-mono border border-[#D9D1C4] bg-[#F7F2EA] text-[#2B2B2B]">
                      {ord.status}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {ord.roomsSummary.map((grp) => (
                      <div
                        key={grp.roomName}
                        className="p-3 bg-[#F7F2EA] border border-[#D9D1C4]"
                      >
                        <div className="flex justify-between text-xs font-medium text-[#2B2B2B] mb-1.5">
                          <span>{grp.roomName}</span>
                          <span className="font-mono tabular-nums">
                            {grp.roomSubtotal > 0
                              ? formatINR(grp.roomSubtotal)
                              : 'Swatch cutting'}
                          </span>
                        </div>
                        <ul className="space-y-2.5 text-xs text-[#5C5852]">
                          {grp.items.map((it, idx) => {
                            const fab = allFabrics.find((f) => f.id === it.fabricId);
                            const eligible =
                              it.mode !== 'swatch' &&
                              (isLiningEligibleItem(it, fab) ||
                                Boolean(it.liningChoice));
                            const bd = eligible
                              ? buildLiningBreakdown(it, liningConfig)
                              : null;
                            const activeChoice = normalizeLiningChoice(
                              it.liningChoice
                            );
                            const itemKey = `${ord.id}-${grp.roomName}-${it.fabricId}-${idx}`;
                            const isBusy = liningBusyKey === itemKey;

                            return (
                              <li key={`${it.fabricId}-${idx}`} className="space-y-1.5">
                                <div className="flex justify-between gap-2">
                                  <span>
                                    {it.fabricName} ({it.variantName}) ·{' '}
                                    {it.mode === 'swatch'
                                      ? 'Swatch cutting'
                                      : `${it.metres} m (${it.mode})`}
                                  </span>
                                  <span className="font-mono text-[#2B2B2B]">
                                    {it.mode === 'swatch'
                                      ? 'Swatch'
                                      : formatINR(it.metres * it.pricePerMetre)}
                                  </span>
                                </div>

                                {bd && (
                                  <div className="border-l-2 border-[#B08D57]/55 pl-2.5 py-0.5 text-[11px] space-y-1">
                                    <p className="text-[#2B2B2B]">
                                      <span className="font-medium">
                                        Lining: {bd.choiceLabel}
                                      </span>{' '}
                                      <span className="text-[#5C5852]">
                                        ({bd.stitchNote})
                                      </span>
                                    </p>
                                    {bd.hasLining && (
                                      <p className="text-[#5C5852] font-mono tabular-nums">
                                        Lining qty: {bd.quantityText} · Lining cost:{' '}
                                        {bd.costText}
                                      </p>
                                    )}
                                    {bd.edgeLightNote && (
                                      <p className="text-[#7A1F32]">
                                        {bd.edgeLightNote}
                                      </p>
                                    )}

                                    {editableLining && onUpdateOrderLining ? (
                                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                        <span className="text-[10.5px] font-mono uppercase text-[#5C5852]">
                                          Change lining:
                                        </span>
                                        {LINING_CHOICES.map((opt) => {
                                          const selected = activeChoice === opt;
                                          const avail = isLiningOptionAvailable(
                                            opt,
                                            liningConfig
                                          );
                                          if (!avail && !selected) return null;
                                          return (
                                            <button
                                              key={opt}
                                              type="button"
                                              disabled={isBusy || selected}
                                              onClick={async () => {
                                                setLiningBusyKey(itemKey);
                                                setLiningFeedback(null);
                                                try {
                                                  await onUpdateOrderLining(
                                                    ord,
                                                    {
                                                      roomName: grp.roomName,
                                                      fabricId: it.fabricId,
                                                      variantName: it.variantName,
                                                    },
                                                    { liningChoice: opt }
                                                  );
                                                  setLiningFeedback({
                                                    orderId: ord.id,
                                                    tone: 'success',
                                                    text: `Updated lining to ${LINING_CHOICE_LABELS[opt]}.`,
                                                  });
                                                } catch (err) {
                                                  setLiningFeedback({
                                                    orderId: ord.id,
                                                    tone: 'error',
                                                    text:
                                                      err instanceof Error
                                                        ? err.message
                                                        : 'Could not update lining right now.',
                                                  });
                                                } finally {
                                                  setLiningBusyKey(null);
                                                }
                                              }}
                                              className={`px-2 py-0.5 text-[10.5px] border transition-colors ${
                                                selected
                                                  ? 'bg-[#2B2B2B] text-[#F7F2EA] border-[#2B2B2B]'
                                                  : 'bg-[#FBF8F3] text-[#2B2B2B] border-[#D9D1C4] hover:border-[#2B2B2B] cursor-pointer'
                                              } disabled:opacity-60`}
                                            >
                                              {LINING_CHOICE_LABELS[opt]}
                                            </button>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <p className="text-[10.5px] text-[#6D6A65] font-mono">
                                        Lining locked — order is {ord.status.toLowerCase()}.
                                      </p>
                                    )}
                                  </div>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>

                  {feedbackForOrder && (
                    <p
                      role="status"
                      className={`text-xs px-3 py-2 border ${
                        feedbackForOrder.tone === 'error'
                          ? 'bg-[#F7ECEE] border-[#D8B4BC] text-[#7A1F32]'
                          : 'bg-[#DDE2D5]/70 border-[#C6CEBC] text-[#2B2B2B]'
                      }`}
                    >
                      {feedbackForOrder.text}
                    </p>
                  )}

                  <p className="text-[11px] text-[#5C5852] leading-relaxed border-t border-[#D9D1C4]/70 pt-2.5">
                    {CURTAIN_ESTIMATE_DISCLAIMER}
                  </p>

                  <p className="text-xs text-[#5C5852]">
                    Delivery: {ord.deliveryAddress} · PIN {ord.pinCode}
                  </p>
                </article>
                );
              })
            )}
          </div>
        )}

        {/* Section 2: Home Visits */}
        {accountSection === 'consultations' && (
          <div className="mt-6 space-y-4">
            {customerConsultancies.length === 0 ? (
              <div className="p-8 bg-[#FBF8F3] border border-[#D9D1C4] text-center space-y-3">
                <Calendar className="w-6 h-6 mx-auto text-[#5C5852]" />
                <p className="font-serif text-xl text-[#2B2B2B]">
                  No home visits booked yet
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('booking')}
                  className="inline-flex items-center gap-1.5 bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] px-4 py-2.5 text-xs font-medium cursor-pointer transition-colors"
                >
                  <span>Book a home visit</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              customerConsultancies.map((bk) => (
                <article
                  key={bk.id}
                  className="bg-[#FBF8F3] border border-[#D9D1C4] p-5 sm:p-6 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#D9D1C4]">
                    <div>
                      <p className="text-[11px] font-mono text-[#5C5852]">
                        {bk.bookingCode}
                      </p>
                      <h2 className="font-serif text-xl text-[#2B2B2B] mt-0.5 flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-[#5C5852]" />
                        <span>
                          {bk.preferredDate} · {bk.timeSlot}
                        </span>
                      </h2>
                    </div>
                    <span className="px-2.5 py-1 text-[11px] font-mono border border-[#D9D1C4] bg-[#F7F2EA] text-[#2B2B2B]">
                      {bk.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C5852]">
                    {bk.address} · PIN {bk.pinCode}
                  </p>
                </article>
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-12">
      <p className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-[#5C5852] mb-1.5">
        Account
      </p>
      <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#2B2B2B] uppercase tracking-[-0.025em]">
        Sign In with Google.
      </h1>
      <p className="mt-2 text-sm text-[#5C5852] leading-relaxed">
        Track your home visits and room-wise order history across your devices.
      </p>

      <div className="mt-6 bg-[#FBF8F3] border border-[#D9D1C4] p-6 space-y-4">
        <button
          type="button"
          onClick={() => {
            void onGoogleSignIn();
          }}
          className="w-full bg-[#7A1F32] hover:bg-[#611827] text-[#F7F2EA] py-3.5 px-4 text-sm font-medium cursor-pointer transition-colors"
        >
          Continue with Google
        </button>
        {authError && (
          <p
            role="alert"
            className="text-xs text-[#7A1F32] bg-[#F7ECEE] border border-[#D8B4BC] px-3.5 py-2.5"
          >
            {authError}
          </p>
        )}
        <p className="text-[11.5px] text-[#5C5852] leading-relaxed">
          No account is needed to browse or book a home visit.
        </p>
      </div>
    </div>
  );
}
