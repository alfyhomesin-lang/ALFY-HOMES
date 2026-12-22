import { useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowRight,
  Bookmark,
  Calendar,
  Check,
  Clock,
  Lock,
  LogOut,
  Package,
  RefreshCw,
  X,
} from 'lucide-react';
import { formatINR } from '../data/fabrics';
import {
  PBKDF2_ITERATIONS,
  formatIndianMobile,
  hashPassword,
  isValidIndianMobile,
  normalizeIndianMobile,
  verifyPassword,
} from '../lib/crypto';
import {
  DEFAULT_CONSULTANCY_CONFIG,
  makeSlotId,
} from '../lib/firestoreService';
import type {
  BookedSlotDoc,
  ConsultancyAvailabilityConfig,
  ConsultancyBooking,
  CustomerAccount,
  CustomerSession,
  Fabric,
  FabricOrder,
  PageRoute,
} from '../types';
import { FabricSwatch } from './FabricSwatch';

interface AccountPageProps {
  session: CustomerSession | null;
  firebaseUser: User | null;
  authError?: string | null;
  accounts: CustomerAccount[];
  cartCount: number;
  customerConsultancies: ConsultancyBooking[];
  customerOrders: FabricOrder[];
  wishlistFabrics: Fabric[];
  consultancyConfig?: ConsultancyAvailabilityConfig;
  bookedSlots?: Record<string, BookedSlotDoc>;
  onGoogleSignIn: () => Promise<void>;
  onGoogleSignOut: () => Promise<void>;
  onRequestReschedule: (
    bookingId: string,
    requestedDate: string,
    requestedSlot: string,
    reason: string
  ) => Promise<void>;
  onRequestCancel: (bookingId: string, reason: string) => Promise<void>;
  onRemoveWishlist?: (fabricId: string) => void;
  onOpenFabric?: (fabricId: string) => void;
  onRegister: (account: CustomerAccount) => void;
  onSignIn: (session: CustomerSession) => void;
  onSignOut: () => void;
  onNavigate: (route: PageRoute) => void;
}

export function AccountPage({
  session,
  firebaseUser,
  authError,
  accounts,
  cartCount,
  customerConsultancies,
  customerOrders,
  wishlistFabrics,
  consultancyConfig = DEFAULT_CONSULTANCY_CONFIG,
  bookedSlots = {},
  onGoogleSignIn,
  onGoogleSignOut,
  onRequestReschedule,
  onRequestCancel,
  onRemoveWishlist,
  onOpenFabric,
  onRegister,
  onSignIn,
  onSignOut,
  onNavigate,
}: AccountPageProps) {
  const [accountSection, setAccountSection] = useState<
    'consultations' | 'orders' | 'saved'
  >('consultations');

  // Reschedule / Cancel UI state
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [rescheduleSlot, setRescheduleSlot] = useState(
    consultancyConfig.timeSlots[0] || '10:00 AM – 12:00 PM'
  );
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Legacy local mobile prefill form
  const [showLocalForm, setShowLocalForm] = useState(false);
  const [tab, setTab] = useState<'signin' | 'create'>('signin');
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rescheduleSlotOptions = useMemo(() => {
    return consultancyConfig.timeSlots.map((slotLabel) => {
      const id = makeSlotId(rescheduleDate, slotLabel);
      const doc = bookedSlots[id];
      const cap = doc?.capacity || consultancyConfig.defaultSlotCapacity || 2;
      const bookedCount = doc?.bookedCount ?? 0;
      const blocked = Boolean(doc?.blockedByStaff);
      const remaining = Math.max(0, cap - bookedCount);
      return {
        slotLabel,
        available: !blocked && remaining > 0,
      };
    });
  }, [bookedSlots, consultancyConfig, rescheduleDate]);

  const handleSubmitReschedule = async (bookingId: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await onRequestReschedule(
        bookingId,
        rescheduleDate,
        rescheduleSlot,
        rescheduleReason
      );
      setRescheduleId(null);
      setRescheduleReason('');
      setActionNotice('Reschedule request sent to our studio team.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmCancel = async (bookingId: string) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      await onRequestCancel(bookingId, cancelReason);
      setCancelId(null);
      setCancelReason('');
      setActionNotice('Your consultation booking has been cancelled.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleLocalSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const normalized = normalizeIndianMobile(mobile);
    if (!isValidIndianMobile(normalized)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (password.length === 0) {
      setError('Please enter your password.');
      return;
    }

    setBusy(true);
    try {
      const account = accounts.find((a) => a.mobile === normalized);
      if (!account) {
        setError(
          'No local profile found for that mobile number. Switch to Create profile or sign in with Google.'
        );
        return;
      }
      const ok = await verifyPassword(
        password,
        account.saltHex,
        account.passwordHashHex,
        account.iterations
      );
      if (!ok) {
        setError('That password does not match our record. Please try again.');
        return;
      }
      onSignIn({
        accountId: account.id,
        name: account.name,
        mobile: account.mobile,
        signedInAt: new Date().toISOString(),
      });
      setPassword('');
    } finally {
      setBusy(false);
    }
  };

  const handleLocalCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    const normalized = normalizeIndianMobile(mobile);
    if (!isValidIndianMobile(normalized)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (accounts.some((a) => a.mobile === normalized)) {
      setError('An account with that mobile number already exists here.');
      return;
    }

    setBusy(true);
    try {
      const { saltHex, passwordHashHex, iterations } =
        await hashPassword(password);
      const newAccount: CustomerAccount = {
        id: `acc-${Date.now()}`,
        name: name.trim(),
        mobile: normalized,
        saltHex,
        passwordHashHex,
        iterations,
        createdAt: new Date().toISOString(),
      };
      onRegister(newAccount);
      onSignIn({
        accountId: newAccount.id,
        name: newAccount.name,
        mobile: newAccount.mobile,
        signedInAt: new Date().toISOString(),
      });
      setPassword('');
      setConfirmPassword('');
    } finally {
      setBusy(false);
    }
  };

  if (firebaseUser || session) {
    const displayName =
      firebaseUser?.displayName || session?.name || 'Valued Guest';
    const firstName = displayName.trim().split(/\s+/)[0];

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-12">
        <div className="pb-6 border-b border-[#D6D6D3] flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-[#A7957E] mb-1.5">
              {firebaseUser ? 'Signed in with Google' : 'Local browser profile'}
            </p>
            <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-[#111111] uppercase tracking-[-0.025em]">
              Hello, {firstName}.
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {!firebaseUser && (
              <button
                type="button"
                onClick={() => {
                  void onGoogleSignIn();
                }}
                className="inline-flex items-center gap-2 bg-[#000000] text-white px-4 py-2 text-xs font-medium cursor-pointer"
              >
                <span>Connect Google for My Consultations</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (firebaseUser) {
                  void onGoogleSignOut();
                }
                if (session) {
                  onSignOut();
                }
              }}
              className="inline-flex items-center gap-2 border border-[#EAEAEA] hover:border-[#000000] bg-white px-4 py-2 text-xs font-medium text-[#111111] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

        {/* Account summary */}
        <dl className="py-5 border-b border-[#EAEAEA] grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm">
          <div>
            <dt className="text-xs text-[#888888]">Full name</dt>
            <dd className="mt-1 text-[#111111] font-medium">{displayName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#888888]">
              {firebaseUser ? 'Email' : 'Mobile'}
            </dt>
            <dd className="mt-1 font-mono text-[#111111] break-all">
              {firebaseUser?.email
                ? firebaseUser.email
                : session?.mobile
                  ? formatIndianMobile(session.mobile)
                  : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#888888]">Project status</dt>
            <dd className="mt-1 text-[#111111]">
              {cartCount} room item{cartCount === 1 ? '' : 's'} ·{' '}
              {wishlistFabrics.length} saved fabric
              {wishlistFabrics.length === 1 ? '' : 's'}
            </dd>
          </div>
        </dl>

        {/* Quick actions */}
        <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => onNavigate('collection')}
            className="p-5 bg-white border border-[#EAEAEA] hover:border-[#000000] text-left cursor-pointer transition-colors"
          >
            <p className="font-serif text-xl text-[#111111]">
              Explore collection
            </p>
            <p className="mt-1 text-xs text-[#555555]">
              Assign curtain &amp; sofa fabrics room by room
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#111111]">
              Shop fabrics <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('cart')}
            className="p-5 bg-white border border-[#EAEAEA] hover:border-[#000000] text-left cursor-pointer transition-colors"
          >
            <p className="font-serif text-xl text-[#111111]">Room cart</p>
            <p className="mt-1 text-xs text-[#555555] font-mono tabular-nums">
              {cartCount} item{cartCount === 1 ? '' : 's'} organized by room
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#111111]">
              Open cart <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('booking')}
            className="p-5 bg-white border border-[#EAEAEA] hover:border-[#000000] text-left cursor-pointer transition-colors"
          >
            <p className="font-serif text-xl text-[#111111]">
              Book consultancy
            </p>
            <p className="mt-1 text-xs text-[#555555]">
              Free home swatches &amp; measurement visits
            </p>
            <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#111111]">
              Schedule free visit <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </div>

        {/* Account Sub-Navigation */}
        <div className="mt-10 border-b border-[#EAEAEA] flex flex-wrap gap-6">
          <button
            type="button"
            onClick={() => setAccountSection('consultations')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              accountSection === 'consultations'
                ? 'border-[#000000] text-[#111111]'
                : 'border-transparent text-[#888888] hover:text-[#111111]'
            }`}
          >
            My Consultations ({customerConsultancies.length})
          </button>
          <button
            type="button"
            onClick={() => setAccountSection('orders')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              accountSection === 'orders'
                ? 'border-[#000000] text-[#111111]'
                : 'border-transparent text-[#888888] hover:text-[#111111]'
            }`}
          >
            Room-Wise Order History ({customerOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setAccountSection('saved')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              accountSection === 'saved'
                ? 'border-[#000000] text-[#111111]'
                : 'border-transparent text-[#888888] hover:text-[#111111]'
            }`}
          >
            Saved Fabrics ({wishlistFabrics.length})
          </button>
        </div>

        {actionNotice && (
          <div className="mt-5 p-3.5 bg-[#FAFAFA] border border-[#000000]/30 text-xs text-[#111111] flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <Check className="w-3.5 h-3.5" />
              {actionNotice}
            </span>
            <button
              type="button"
              onClick={() => setActionNotice(null)}
              className="text-[#555555] hover:text-[#111111] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Section 1: My Consultations */}
        {accountSection === 'consultations' && (
          <div className="mt-6 space-y-4">
            {!firebaseUser ? (
              <div className="p-6 bg-[#FAFAFA] border border-[#EAEAEA] text-xs text-[#555555] space-y-3">
                <p>
                  Sign in with Google to view your booked swatch consultations,
                  measurement visits, post-visit room measurements, and
                  reschedule options.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void onGoogleSignIn();
                  }}
                  className="bg-[#000000] text-white px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  Continue with Google
                </button>
              </div>
            ) : customerConsultancies.length === 0 ? (
              <div className="p-8 bg-white border border-[#EAEAEA] text-center space-y-3">
                <Calendar className="w-6 h-6 mx-auto text-[#888888]" />
                <p className="font-serif text-xl text-[#111111]">
                  No consultations booked under this account yet
                </p>
                <p className="text-xs text-[#555555] max-w-md mx-auto">
                  Book a complimentary at-home fabric swatch consultation or
                  free home measurement visit to see it tracked here.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('booking')}
                  className="bg-[#000000] text-white px-5 py-2.5 text-xs font-medium cursor-pointer"
                >
                  Book Free Consultancy
                </button>
              </div>
            ) : (
              customerConsultancies.map((bk) => {
                const canModify =
                  bk.status !== 'Visit Completed' && bk.status !== 'Cancelled';
                const hasRecordedMeasurements =
                  bk.rooms.some((r) => Boolean(r.recordedMeasurements)) ||
                  Boolean(bk.outcomeSummary) ||
                  Boolean(bk.swatchesTakenSummary);

                return (
                  <article
                    key={bk.id}
                    className="bg-white border border-[#EAEAEA] p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#EAEAEA]">
                      <div>
                        <p className="text-[11px] font-mono text-[#888888]">
                          {bk.bookingCode} ·{' '}
                          {bk.serviceType === 'swatch'
                            ? 'At-Home Swatch Consultation'
                            : bk.serviceType === 'measurement'
                              ? 'Home Measurement Visit'
                              : 'Combined Swatches + Measurement'}
                        </p>
                        <h2 className="font-serif text-xl text-[#111111] mt-0.5 flex items-center gap-2">
                          <Clock className="w-4 h-4 text-[#555555]" />
                          <span>
                            {bk.preferredDate} · {bk.timeSlot}
                          </span>
                        </h2>
                      </div>
                      <span className="px-2.5 py-1 text-[11px] font-mono border border-[#EAEAEA] bg-[#FAFAFA] text-[#111111]">
                        {bk.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <p className="text-[#888888] mb-1">Rooms &amp; brief</p>
                        <ul className="space-y-1 text-[#111111]">
                          {bk.rooms.map((rm) => (
                            <li key={rm.id}>
                              <span className="font-medium">{rm.roomName}</span>
                              {rm.details ? ` — ${rm.details}` : ''}
                              {rm.recordedMeasurements && (
                                <p className="text-[11px] font-mono text-[#111111] bg-[#FAFAFA] border border-[#EAEAEA] px-2 py-1 mt-1">
                                  Recorded measurements: {rm.recordedMeasurements}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <p className="text-[#888888] mb-1">Address</p>
                        <p className="text-[#111111]">
                          {bk.address} · PIN {bk.pinCode}
                        </p>
                        {bk.assignedStaffName && (
                          <p className="text-[#555555] mt-2">
                            Assigned specialist:{' '}
                            <span className="text-[#111111] font-medium">
                              {bk.assignedStaffName}
                            </span>
                          </p>
                        )}
                      </div>
                    </div>

                    {bk.selectedFabrics.length > 0 && (
                      <div className="pt-2 border-t border-[#EAEAEA]">
                        <p className="text-[11px] text-[#888888] mb-1.5">
                          Swatches requested ({bk.selectedFabrics.length})
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {bk.selectedFabrics.map((sw, idx) => (
                            <span
                              key={`${sw.fabricId}-${idx}`}
                              className="px-2.5 py-1 text-[11px] bg-[#FAFAFA] border border-[#EAEAEA] text-[#111111]"
                            >
                              {sw.fabricName} · {sw.variantName}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Staff-recorded post-visit outcomes (only displayed after staff saves them) */}
                    {hasRecordedMeasurements && (
                      <div className="p-3.5 bg-[#FAFAFA] border border-[#EAEAEA] space-y-1.5 text-xs">
                        <p className="font-medium text-[#111111]">
                          Post-Visit Summary
                        </p>
                        {bk.swatchesTakenSummary && (
                          <p className="text-[#555555]">
                            Swatches inspected: {bk.swatchesTakenSummary}
                          </p>
                        )}
                        {bk.outcomeSummary && (
                          <p className="text-[#111111]">
                            Outcome: {bk.outcomeSummary}
                          </p>
                        )}
                      </div>
                    )}

                    {bk.rescheduleRequest &&
                      bk.status === 'Reschedule Requested' && (
                        <p className="text-xs bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-[#555555]">
                          Requested reschedule to{' '}
                          <span className="font-mono text-[#111111]">
                            {bk.rescheduleRequest.requestedDate} ·{' '}
                            {bk.rescheduleRequest.requestedSlot}
                          </span>
                          {bk.rescheduleRequest.reason
                            ? ` (${bk.rescheduleRequest.reason})`
                            : ''}
                        </p>
                      )}

                    {canModify && (
                      <div className="pt-2 flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setRescheduleId(
                              rescheduleId === bk.id ? null : bk.id
                            );
                            setCancelId(null);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs border border-[#EAEAEA] hover:border-[#000000] text-[#111111] cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Request Reschedule</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCancelId(cancelId === bk.id ? null : bk.id);
                            setRescheduleId(null);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs border border-[#EAEAEA] hover:border-[#8A2C2C] text-[#555555] hover:text-[#8A2C2C] cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          <span>Cancel Visit</span>
                        </button>
                      </div>
                    )}

                    {/* Inline Reschedule Form */}
                    {rescheduleId === bk.id && (
                      <div className="p-4 bg-[#FAFAFA] border border-[#EAEAEA] space-y-3">
                        <p className="text-xs font-medium text-[#111111]">
                          Request new date &amp; slot
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="date"
                            min={new Date().toISOString().slice(0, 10)}
                            value={rescheduleDate}
                            onChange={(e) => setRescheduleDate(e.target.value)}
                            className="bg-white border border-[#EAEAEA] px-3 py-2 text-xs font-mono text-[#111111]"
                          />
                          <select
                            value={rescheduleSlot}
                            onChange={(e) => setRescheduleSlot(e.target.value)}
                            className="bg-white border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                          >
                            {rescheduleSlotOptions.map((s) => (
                              <option
                                key={s.slotLabel}
                                value={s.slotLabel}
                                disabled={!s.available}
                              >
                                {s.slotLabel}
                                {!s.available ? ' (Unavailable)' : ''}
                              </option>
                            ))}
                          </select>
                        </div>
                        <input
                          type="text"
                          value={rescheduleReason}
                          onChange={(e) => setRescheduleReason(e.target.value)}
                          placeholder="Reason (optional)"
                          className="w-full bg-white border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleSubmitReschedule(bk.id)}
                            className="bg-[#000000] text-white px-4 py-2 text-xs font-medium cursor-pointer"
                          >
                            Submit Reschedule Request
                          </button>
                          <button
                            type="button"
                            onClick={() => setRescheduleId(null)}
                            className="px-3 py-2 text-xs text-[#555555] cursor-pointer"
                          >
                            Close
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Inline Cancel Form */}
                    {cancelId === bk.id && (
                      <div className="p-4 bg-[#F9EDED] border border-[#E6C5C5] space-y-3">
                        <p className="text-xs font-medium text-[#8A2C2C]">
                          Confirm cancellation of {bk.bookingCode}
                        </p>
                        <input
                          type="text"
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder="Optional note for our team"
                          className="w-full bg-white border border-[#E6C5C5] px-3 py-2 text-xs text-[#111111]"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => handleConfirmCancel(bk.id)}
                            className="bg-[#8A2C2C] text-white px-4 py-2 text-xs font-medium cursor-pointer"
                          >
                            Confirm Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancelId(null)}
                            className="px-3 py-2 text-xs text-[#555555] cursor-pointer"
                          >
                            Keep Visit
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* Section 2: Room-Wise Order History */}
        {accountSection === 'orders' && (
          <div className="mt-6 space-y-4">
            {!firebaseUser ? (
              <div className="p-6 bg-[#FAFAFA] border border-[#EAEAEA] text-xs text-[#555555] space-y-3">
                <p>
                  Sign in with Google to view your placed fabric orders organized
                  by room.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    void onGoogleSignIn();
                  }}
                  className="bg-[#000000] text-white px-4 py-2 text-xs font-medium cursor-pointer"
                >
                  Continue with Google
                </button>
              </div>
            ) : customerOrders.length === 0 ? (
              <div className="p-8 bg-white border border-[#EAEAEA] text-center space-y-3">
                <Package className="w-6 h-6 mx-auto text-[#888888]" />
                <p className="font-serif text-xl text-[#111111]">
                  No fabric orders placed yet
                </p>
                <p className="text-xs text-[#555555]">
                  When you submit an order from your room-wise cart, it will
                  appear here grouped by each room.
                </p>
              </div>
            ) : (
              customerOrders.map((ord) => (
                <article
                  key={ord.id}
                  className="bg-white border border-[#EAEAEA] p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#EAEAEA]">
                    <div>
                      <p className="text-[11px] font-mono text-[#888888]">
                        {ord.orderCode} · Placed{' '}
                        {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                      <h2 className="font-serif text-xl text-[#111111] mt-0.5">
                        {ord.roomsSummary.length} Room
                        {ord.roomsSummary.length === 1 ? '' : 's'} ·{' '}
                        {formatINR(ord.subtotal)}
                      </h2>
                    </div>
                    <span className="px-2.5 py-1 text-[11px] font-mono border border-[#EAEAEA] bg-[#FAFAFA] text-[#111111]">
                      {ord.status}
                    </span>
                  </div>

                  <div className="space-y-3">
                    {ord.roomsSummary.map((grp) => (
                      <div
                        key={grp.roomName}
                        className="p-3 bg-[#FAFAFA] border border-[#EAEAEA]"
                      >
                        <div className="flex justify-between text-xs font-medium text-[#111111] mb-1.5">
                          <span>{grp.roomName}</span>
                          <span className="font-mono tabular-nums">
                            {formatINR(grp.roomSubtotal)}
                          </span>
                        </div>
                        <ul className="space-y-1 text-xs text-[#555555]">
                          {grp.items.map((it, idx) => (
                            <li
                              key={`${it.fabricId}-${idx}`}
                              className="flex justify-between gap-2"
                            >
                              <span>
                                {it.fabricName} ({it.variantName}) ·{' '}
                                {it.mode === 'swatch'
                                  ? 'Free Swatch'
                                  : `${it.metres} m (${it.mode})`}
                              </span>
                              <span className="font-mono text-[#111111]">
                                {it.mode === 'swatch'
                                  ? 'FREE'
                                  : formatINR(it.metres * it.pricePerMetre)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>

                  <p className="text-xs text-[#555555]">
                    Delivery: {ord.deliveryAddress} · PIN {ord.pinCode}
                  </p>
                </article>
              ))
            )}
          </div>
        )}

        {/* Section 3: Saved Fabrics */}
        {accountSection === 'saved' && (
          <div className="mt-6">
            {wishlistFabrics.length === 0 ? (
              <div className="p-8 bg-white border border-[#EAEAEA] text-center space-y-3">
                <Bookmark className="w-6 h-6 mx-auto text-[#888888]" />
                <p className="font-serif text-xl text-[#111111]">
                  No bookmarked fabrics yet
                </p>
                <p className="text-xs text-[#555555]">
                  Save fabrics across the Collection or Fabric Finder to
                  quickly shortlist them for rooms and home swatch visits.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {wishlistFabrics.map((fab) => {
                  const primary = fab.variants[0];
                  return (
                    <div
                      key={fab.id}
                      className="bg-white border border-[#EAEAEA] p-4 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenFabric?.(fab.id)}
                        className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="w-12 h-12 shrink-0 border border-[#EAEAEA] overflow-hidden">
                          <FabricSwatch
                            hex={primary.hex}
                            accentHex={primary.accentHex}
                            weave={fab.weave}
                            opacity={fab.opacity}
                            view="flat"
                            photoUrl={fab.photoUrl}
                            className="w-full h-full"
                            label={fab.name}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#111111] truncate">
                            {fab.name}
                          </p>
                          <p className="text-xs font-mono text-[#555555]">
                            {formatINR(fab.pricePerMetre)}/m
                          </p>
                        </div>
                      </button>
                      {onRemoveWishlist && (
                        <button
                          type="button"
                          onClick={() => onRemoveWishlist(fab.id)}
                          aria-label={`Remove ${fab.name} from saved`}
                          className="p-1.5 text-[#888888] hover:text-[#111111] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-12">
      <p className="text-[10.5px] font-mono tracking-[0.16em] uppercase text-[#A7957E] mb-1.5">
        Customer Account
      </p>
      <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#111111] uppercase tracking-[-0.025em]">
        Sign In to Manage Visits &amp; Orders.
      </h1>
      <p className="mt-2 text-sm text-[#555555] leading-relaxed">
        Track upcoming home swatch &amp; measurement consultations, view
        recorded room measurements, and manage room-wise fabric orders.
      </p>

      <div className="mt-6 bg-white border border-[#EAEAEA] p-6 space-y-4">
        <button
          type="button"
          onClick={() => {
            void onGoogleSignIn();
          }}
          className="w-full bg-[#000000] hover:bg-[#111111] text-white py-3.5 px-4 text-sm font-medium cursor-pointer"
        >
          Continue with Google
        </button>
        {authError && (
          <p
            role="alert"
            className="text-xs text-[#8A2C2C] bg-[#F9EDED] border border-[#E6C5C5] px-3.5 py-2.5"
          >
            {authError}
          </p>
        )}
        <p className="text-[11.5px] text-[#888888] leading-relaxed">
          Your consultations, saved fabrics, and room-wise order history stay
          securely linked to your Google account across devices.
        </p>
      </div>

      {/* Optional local browser contact prefill */}
      <div className="mt-6 pt-5 border-t border-[#EAEAEA]">
        <button
          type="button"
          onClick={() => setShowLocalForm((v) => !v)}
          className="text-xs text-[#555555] hover:text-[#111111] underline underline-offset-4 cursor-pointer"
        >
          {showLocalForm
            ? 'Hide browser-only contact prefill'
            : 'Or use browser-only mobile prefill without Google'}
        </button>

        {showLocalForm && (
          <div className="mt-4">
            <div className="grid grid-cols-2 border border-[#EAEAEA] bg-[#FAFAFA] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setTab('signin');
                  setError(null);
                }}
                className={`py-2 text-xs font-medium cursor-pointer transition-colors ${
                  tab === 'signin'
                    ? 'bg-[#000000] text-white'
                    : 'text-[#555555] hover:text-[#111111]'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('create');
                  setError(null);
                }}
                className={`py-2 text-xs font-medium cursor-pointer transition-colors ${
                  tab === 'create'
                    ? 'bg-[#000000] text-white'
                    : 'text-[#555555] hover:text-[#111111]'
                }`}
              >
                Create profile
              </button>
            </div>

            {tab === 'signin' ? (
              <form
                onSubmit={handleLocalSignIn}
                noValidate
                className="mt-4 space-y-3"
              >
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full bg-white border border-[#EAEAEA] px-3.5 py-2.5 text-sm font-mono text-[#111111]"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full bg-white border border-[#EAEAEA] px-3.5 py-2.5 text-sm text-[#111111]"
                />
                {error && (
                  <p className="text-xs text-[#8A2C2C] bg-[#F9EDED] border border-[#E6C5C5] px-3 py-2">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full bg-[#000000] text-white py-2.5 text-xs font-medium cursor-pointer"
                >
                  {busy ? 'Verifying...' : 'Sign in locally'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleLocalCreate}
                noValidate
                className="mt-4 space-y-3"
              >
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className="w-full bg-white border border-[#EAEAEA] px-3.5 py-2.5 text-sm text-[#111111]"
                />
                <input
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full bg-white border border-[#EAEAEA] px-3.5 py-2.5 text-sm font-mono text-[#111111]"
                />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password (8+ characters)"
                  className="w-full bg-white border border-[#EAEAEA] px-3.5 py-2.5 text-sm text-[#111111]"
                />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  className="w-full bg-white border border-[#EAEAEA] px-3.5 py-2.5 text-sm text-[#111111]"
                />
                {error && (
                  <p className="text-xs text-[#8A2C2C] bg-[#F9EDED] border border-[#E6C5C5] px-3 py-2">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full bg-[#000000] text-white py-2.5 text-xs font-medium cursor-pointer"
                >
                  {busy ? 'Saving...' : 'Create local profile'}
                </button>
              </form>
            )}

            <div className="mt-4 flex items-start gap-2 text-[11px] text-[#888888]">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <p>
                Local profiles stay in this browser with{' '}
                {PBKDF2_ITERATIONS.toLocaleString('en-IN')}-round PBKDF2-SHA256
                hashing.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
