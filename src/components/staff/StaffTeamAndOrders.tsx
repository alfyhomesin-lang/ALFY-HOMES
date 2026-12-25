import { useState, type FormEvent } from 'react';
import { Check, Plus, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { formatINR } from '../../data/fabrics';
import {
  createStaffInvite,
  deleteStaffInvite,
  updateFabricOrder,
  updateStaffInvite,
  updateStaffMemberPermissions,
} from '../../lib/firestoreService';
import {
  canTransitionOrderStatus,
  isOrderWaitingForMeasurement,
} from '../../lib/selectionRules';
import {
  LINING_CHOICE_LABELS,
  LINING_TO_BE_CONFIRMED,
  buildLiningBreakdown,
  canEditOrderLining,
  isLiningEligibleItem,
  isLiningOptionAvailable,
  normalizeLiningChoice,
  summarizeOrderLiningStatus,
} from '../../lib/lining';
import type {
  CurtainLiningChoice,
  Fabric,
  FabricOrder,
  LiningConfig,
  OrderStatus,
  StaffAuditLog,
  StaffInvite,
  StaffMember,
  StaffRole,
} from '../../types';

const LINING_OPTIONS: CurtainLiningChoice[] = [
  'none',
  'semi-blackout',
  'blackout-100',
];

const ORDER_STATUSES: OrderStatus[] = [
  'Placed',
  'Confirmed',
  'In Preparation',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

export function StaffOrdersPanel({
  orders,
  fabrics = [],
  liningConfig,
  currentStaff,
  staffMembers,
  onUpdateOrderLining,
  onFlash,
}: {
  orders: FabricOrder[];
  fabrics?: Fabric[];
  liningConfig?: LiningConfig;
  currentStaff: StaffMember;
  staffMembers: StaffMember[];
  onUpdateOrderLining?: (
    order: FabricOrder,
    matcher: { roomName?: string; fabricId: string; variantName?: string },
    patch: { liningChoice: CurtainLiningChoice; liningMetres?: number | null }
  ) => Promise<void>;
  onFlash: (msg: string) => void;
}) {
  const [filterStatus, setFilterStatus] = useState<'all' | OrderStatus>('all');
  const [liningMetresDrafts, setLiningMetresDrafts] = useState<
    Record<string, string>
  >({});
  const [busyItemKey, setBusyItemKey] = useState<string | null>(null);
  const visibleOrders = orders.filter(
    (o) => filterStatus === 'all' || o.status === filterStatus
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-normal text-[#111111]">
            Room-Wise Orders ({visibleOrders.length})
          </h2>
          <p className="text-xs text-[#555555]">
            View customer fabric orders organized by room, curtain lining specs, delivery details &amp; fulfilment stage.
          </p>
        </div>

        <select
          value={filterStatus}
          onChange={(e) =>
            setFilterStatus(e.target.value as 'all' | OrderStatus)
          }
          className="bg-white border border-[#EAEAEA] px-3 py-1.5 text-xs text-[#111111]"
        >
          <option value="all">All Order Statuses</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {visibleOrders.length === 0 ? (
        <div className="p-8 bg-white border border-[#EAEAEA] text-center text-xs text-[#555555]">
          No placed fabric orders match this filter.
        </div>
      ) : (
        <div className="space-y-4">
          {visibleOrders.map((ord) => {
            const liningSummary = summarizeOrderLiningStatus(
              ord.items,
              liningConfig
            );
            const editableLining = canEditOrderLining(ord.status);
            return (
            <article
              key={ord.id}
              className="bg-white border border-[#EAEAEA] p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#EAEAEA]">
                <div>
                  <p className="text-[11px] font-mono text-[#888888]">
                    {ord.orderCode} ·{' '}
                    {new Date(ord.createdAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    · PIN {ord.pinCode}
                  </p>
                  <h3 className="text-base font-medium text-[#111111] mt-0.5">
                    {ord.customerName} ·{' '}
                    <span className="font-mono text-xs text-[#555555]">
                      +91 {ord.phone}
                    </span>
                  </h3>
                  <p className="text-xs text-[#555555] mt-0.5">
                    {ord.deliveryAddress}
                  </p>
                  {liningSummary.hasAnyLining && (
                    <p className="text-[11px] font-mono text-[#2B2B2B] mt-1">
                      Curtain lining (stitched):{' '}
                      {liningSummary.hasUnconfirmedLining
                        ? LINING_TO_BE_CONFIRMED
                        : formatINR(liningSummary.confirmedLiningSubtotal)}
                      {liningSummary.hasUnconfirmedLining &&
                      liningSummary.confirmedLiningSubtotal > 0
                        ? ` (${formatINR(liningSummary.confirmedLiningSubtotal)} confirmed + pending items)`
                        : ''}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-medium text-[#111111] mr-2">
                    Cloth {formatINR(ord.subtotal)}
                  </span>
                  {isOrderWaitingForMeasurement(ord) && (
                    <button
                      type="button"
                      onClick={async () => {
                        await updateFabricOrder(
                          ord,
                          { measurementsCompleted: true },
                          currentStaff
                        );
                        onFlash(`Marked measurements completed for ${ord.orderCode}.`);
                      }}
                      className="px-2.5 py-1.5 text-[11px] font-medium bg-[#7A1F32] text-[#F7F2EA] cursor-pointer"
                    >
                      Mark measured (release hold)
                    </button>
                  )}
                  {ord.measurementNeeded && ord.measurementsCompleted && (
                    <span className="px-2 py-1 text-[10.5px] font-mono bg-[#DDE2D5] text-[#2B2B2B] border border-[#C6CEBC]">
                      Measured
                    </span>
                  )}
                  <select
                    value={ord.status}
                    onChange={async (e) => {
                      const nextStatus = e.target.value as OrderStatus;
                      try {
                        await updateFabricOrder(
                          ord,
                          { status: nextStatus },
                          currentStaff
                        );
                        onFlash(`${ord.orderCode} updated to ${nextStatus}.`);
                      } catch (err) {
                        onFlash(
                          err instanceof Error
                            ? err.message
                            : 'Order is waiting for measurements.'
                        );
                      }
                    }}
                    className="bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-1.5 text-xs text-[#111111]"
                  >
                    {ORDER_STATUSES.map((st) => {
                      const blocked = !canTransitionOrderStatus(ord, st);
                      return (
                        <option key={st} value={st} disabled={blocked}>
                          {st}{blocked ? ' (needs measurement)' : ''}
                        </option>
                      );
                    })}
                  </select>

                  {currentStaff.role === 'ADMIN' && (
                    <select
                      value={ord.assignedStaffUid}
                      onChange={async (e) => {
                        const m = staffMembers.find(
                          (x) => x.uid === e.target.value
                        );
                        await updateFabricOrder(
                          ord,
                          {
                            assignedStaffUid: e.target.value,
                            assignedStaffName: m?.displayName ?? '',
                          },
                          currentStaff
                        );
                        onFlash(`Updated assignee for ${ord.orderCode}.`);
                      }}
                      className="bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-1.5 text-xs text-[#111111]"
                    >
                      <option value="">Unassigned</option>
                      {staffMembers
                        .filter((m) => m.active)
                        .map((m) => (
                          <option key={m.uid} value={m.uid}>
                            {m.displayName}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ord.roomsSummary.map((grp) => (
                  <div
                    key={grp.roomName}
                    className="p-3 bg-[#FAFAFA] border border-[#EAEAEA] text-xs space-y-2.5"
                  >
                    <div className="flex justify-between font-medium text-[#111111]">
                      <span>{grp.roomName}</span>
                      <span className="font-mono">
                        {formatINR(grp.roomSubtotal)}
                      </span>
                    </div>
                    {grp.items.map((it, idx) => {
                      const fab = fabrics.find((f) => f.id === it.fabricId);
                      const eligible =
                        it.mode !== 'swatch' &&
                        (isLiningEligibleItem(it, fab) ||
                          Boolean(it.liningChoice));
                      const bd = eligible
                        ? buildLiningBreakdown(it, liningConfig)
                        : null;
                      const activeChoice = normalizeLiningChoice(it.liningChoice);
                      const itemKey = `${ord.id}-${grp.roomName}-${it.fabricId}-${idx}`;
                      const draftMetres =
                        liningMetresDrafts[itemKey] ??
                        (typeof it.liningMetres === 'number' && it.liningMetres > 0
                          ? String(it.liningMetres)
                          : '');

                      return (
                        <div
                          key={`${it.fabricId}-${idx}`}
                          className="space-y-1.5 border-t border-[#EAEAEA] pt-2 first:border-t-0 first:pt-0"
                        >
                          <p className="text-[11.5px] text-[#555555]">
                            <span className="text-[#111111] font-medium">
                              {it.fabricName}
                            </span>{' '}
                            ({it.variantName}) ·{' '}
                            {it.mode === 'swatch'
                              ? 'Free Swatch'
                              : `${it.metres} m · ${it.mode}`}
                          </p>

                          {bd && (
                            <div className="bg-white border border-[#EAEAEA] p-2.5 space-y-1.5 text-[11px]">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-medium text-[#111111]">
                                  Lining: {bd.choiceLabel}
                                </span>
                                <span className="font-mono text-[#555555]">
                                  Qty: {bd.quantityText} · Cost: {bd.costText}
                                </span>
                              </div>
                              <p className="text-[#555555]">{bd.stitchNote}</p>
                              {bd.edgeLightNote && (
                                <p className="text-[#7A1F32]">{bd.edgeLightNote}</p>
                              )}

                              {editableLining && onUpdateOrderLining ? (
                                <div className="pt-1.5 border-t border-[#EAEAEA] space-y-1.5">
                                  <div className="flex flex-wrap gap-1">
                                    {LINING_OPTIONS.map((opt) => {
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
                                          disabled={busyItemKey === itemKey || selected}
                                          onClick={async () => {
                                            setBusyItemKey(itemKey);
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
                                              onFlash(
                                                `${ord.orderCode}: Updated lining for ${it.fabricName} to ${LINING_CHOICE_LABELS[opt]}.`
                                              );
                                            } catch (err) {
                                              onFlash(
                                                err instanceof Error
                                                  ? err.message
                                                  : 'Unable to update lining.'
                                              );
                                            } finally {
                                              setBusyItemKey(null);
                                            }
                                          }}
                                          className={`px-2 py-0.5 text-[10.5px] border transition-colors ${
                                            selected
                                              ? 'bg-[#111111] text-white border-[#111111]'
                                              : 'bg-[#FAFAFA] text-[#111111] border-[#D8D6D1] hover:border-[#111111] cursor-pointer'
                                          }`}
                                        >
                                          {LINING_CHOICE_LABELS[opt]}
                                        </button>
                                      );
                                    })}
                                  </div>

                                  {activeChoice !== 'none' && (
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <label className="text-[10.5px] text-[#555555]">
                                        Lining metres:
                                      </label>
                                      <input
                                        type="number"
                                        min="0"
                                        step="0.5"
                                        placeholder="To be confirmed"
                                        aria-label={`Lining metres for ${it.fabricName} in ${ord.orderCode}`}
                                        value={draftMetres}
                                        onChange={(e) =>
                                          setLiningMetresDrafts((prev) => ({
                                            ...prev,
                                            [itemKey]: e.target.value,
                                          }))
                                        }
                                        className="w-28 bg-[#FAFAFA] border border-[#D8D6D1] px-2 py-0.5 font-mono text-[11px] text-[#111111]"
                                      />
                                      <button
                                        type="button"
                                        disabled={busyItemKey === itemKey}
                                        onClick={async () => {
                                          const raw = draftMetres.trim();
                                          const parsed = raw ? parseFloat(raw) : null;
                                          const nextMetres =
                                            parsed !== null &&
                                            Number.isFinite(parsed) &&
                                            parsed > 0
                                              ? parsed
                                              : null;
                                          setBusyItemKey(itemKey);
                                          try {
                                            await onUpdateOrderLining(
                                              ord,
                                              {
                                                roomName: grp.roomName,
                                                fabricId: it.fabricId,
                                                variantName: it.variantName,
                                              },
                                              {
                                                liningChoice: activeChoice,
                                                liningMetres: nextMetres,
                                              }
                                            );
                                            onFlash(
                                              nextMetres
                                                ? `${ord.orderCode}: Set lining metres to ${nextMetres} m.`
                                                : `${ord.orderCode}: Marked lining metres "To be confirmed".`
                                            );
                                          } catch (err) {
                                            onFlash(
                                              err instanceof Error
                                                ? err.message
                                                : 'Unable to save lining quantity.'
                                            );
                                          } finally {
                                            setBusyItemKey(null);
                                          }
                                        }}
                                        className="px-2 py-0.5 bg-[#111111] text-white text-[10.5px] cursor-pointer disabled:opacity-50"
                                      >
                                        Save qty
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <p className="text-[10.5px] font-mono text-[#6D6A65]">
                                  Order {ord.status.toLowerCase()} — lining locked
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function StaffTeamPanel({
  currentStaff,
  staffMembers,
  staffInvites,
  auditLogs,
  onFlash,
}: {
  currentStaff: StaffMember;
  staffMembers: StaffMember[];
  staffInvites: StaffInvite[];
  auditLogs: StaffAuditLog[];
  onFlash: (msg: string) => void;
}) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<StaffRole>('STAFF');
  const [canViewAll, setCanViewAll] = useState(true);
  const [canCatalogue, setCanCatalogue] = useState(false);
  const [canSwatches, setCanSwatches] = useState(true);
  const [busy, setBusy] = useState(false);

  if (currentStaff.role !== 'ADMIN') {
    return (
      <div className="p-6 bg-white border border-[#EAEAEA] text-xs text-[#555555]">
        Only authorised administrators can create staff invites, adjust roles,
        or inspect audit logs.
      </div>
    );
  }

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.includes('@') || !inviteName.trim()) return;
    setBusy(true);
    try {
      await createStaffInvite(
        {
          email: inviteEmail,
          displayName: inviteName,
          role: inviteRole,
          canViewAllRequests: canViewAll,
          canUpdateCatalogue: canCatalogue,
          canManageSwatches: canSwatches,
        },
        currentStaff
      );
      setInviteEmail('');
      setInviteName('');
      onFlash(`Staff invite created for ${inviteEmail.trim().toLowerCase()}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-7">
      {/* Invite new staff */}
      <section className="bg-white border border-[#EAEAEA] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#111111]" />
          <h2 className="font-serif text-xl text-[#111111]">
            Authorise New Staff Account
          </h2>
        </div>

        <form onSubmit={handleInviteSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Google email (staff@domain.com)"
              className="bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
            />
            <input
              type="text"
              required
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Full name"
              className="bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as StaffRole)}
              className="bg-[#FAFAFA] border border-[#EAEAEA] px-3 py-2 text-xs text-[#111111]"
            >
              <option value="STAFF">STAFF</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-[#555555]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={canViewAll}
                onChange={(e) => setCanViewAll(e.target.checked)}
              />
              <span>View all customer requests</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={canSwatches}
                onChange={(e) => setCanSwatches(e.target.checked)}
              />
              <span>Manage swatch dispatch</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={canCatalogue}
                onChange={(e) => setCanCatalogue(e.target.checked)}
              />
              <span>Update catalogue &amp; pricing</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 bg-[#000000] text-white px-4 py-2 text-xs font-medium cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Staff Invite</span>
          </button>
        </form>
      </section>

      {/* Active Staff Accounts */}
      <section className="bg-white border border-[#EAEAEA] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#111111]" />
          <h3 className="font-serif text-xl text-[#111111]">
            Team Members ({staffMembers.length})
          </h3>
        </div>
        <div className="divide-y divide-[#EAEAEA]">
          {staffMembers.map((m) => (
            <div
              key={m.uid}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div>
                <p className="font-medium text-[#111111]">
                  {m.displayName}{' '}
                  <span className="font-mono text-[11px] text-[#888888]">
                    ({m.email})
                  </span>
                </p>
                <p className="text-[11px] text-[#555555]">
                  Role: {m.role} ·{' '}
                  {m.active ? 'Active' : 'Deactivated'}
                </p>
              </div>
              {m.uid !== currentStaff.uid && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={m.role}
                    aria-label={`Role for ${m.displayName}`}
                    onChange={async (e) => {
                      const nextRole = e.target.value as StaffRole;
                      await updateStaffMemberPermissions(
                        m,
                        { role: nextRole },
                        currentStaff
                      );
                      onFlash(`Updated role for ${m.displayName} to ${nextRole}.`);
                    }}
                    className="bg-[#FAFAFA] border border-[#EAEAEA] px-2.5 py-1 text-xs text-[#111111]"
                  >
                    <option value="STAFF">STAFF</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateStaffMemberPermissions(
                        m,
                        { canViewAllRequests: !m.canViewAllRequests },
                        currentStaff
                      );
                      onFlash(`Updated inbox scope for ${m.displayName}.`);
                    }}
                    className={`px-2.5 py-1 border cursor-pointer ${
                      m.canViewAllRequests
                        ? 'bg-[#000000] text-white border-[#000000]'
                        : 'bg-[#FAFAFA] text-[#555555] border-[#EAEAEA]'
                    }`}
                  >
                    {m.canViewAllRequests ? '✓ All Requests' : 'Assigned Only'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateStaffMemberPermissions(
                        m,
                        { canManageSwatches: !m.canManageSwatches },
                        currentStaff
                      );
                      onFlash(`Updated swatch access for ${m.displayName}.`);
                    }}
                    className={`px-2.5 py-1 border cursor-pointer ${
                      m.canManageSwatches
                        ? 'bg-[#000000] text-white border-[#000000]'
                        : 'bg-[#FAFAFA] text-[#555555] border-[#EAEAEA]'
                    }`}
                  >
                    {m.canManageSwatches ? '✓ Swatches' : 'Swatches'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateStaffMemberPermissions(
                        m,
                        { canUpdateCatalogue: !m.canUpdateCatalogue },
                        currentStaff
                      );
                      onFlash(`Updated catalogue access for ${m.displayName}.`);
                    }}
                    className={`px-2.5 py-1 border cursor-pointer ${
                      m.canUpdateCatalogue
                        ? 'bg-[#000000] text-white border-[#000000]'
                        : 'bg-[#FAFAFA] text-[#555555] border-[#EAEAEA]'
                    }`}
                  >
                    {m.canUpdateCatalogue ? '✓ Catalogue' : 'Catalogue'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await updateStaffMemberPermissions(
                        m,
                        { active: !m.active },
                        currentStaff
                      );
                      onFlash(
                        `${m.displayName} ${m.active ? 'deactivated' : 'reactivated'}.`
                      );
                    }}
                    className="px-2.5 py-1 border border-[#EAEAEA] hover:border-[#000000] cursor-pointer"
                  >
                    {m.active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Pending / Configured Invites */}
      {staffInvites.length > 0 && (
        <section className="bg-white border border-[#EAEAEA] p-5 space-y-3">
          <h3 className="font-serif text-lg text-[#111111]">
            Pending &amp; Active Invites ({staffInvites.length})
          </h3>
          <div className="divide-y divide-[#EAEAEA] text-xs">
            {staffInvites.map((inv) => (
              <div
                key={inv.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-medium text-[#111111]">
                    {inv.displayName} ({inv.email})
                  </p>
                  <p className="text-[11px] text-[#555555]">
                    {inv.role} · {inv.active ? 'Active' : 'Paused'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateStaffInvite(
                        inv.id,
                        { active: !inv.active },
                        currentStaff
                      );
                      onFlash('Invite status toggled.');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#EAEAEA] cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    <span>{inv.active ? 'Pause' : 'Enable'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteStaffInvite(inv.id, inv.email, currentStaff);
                      onFlash('Invite deleted.');
                    }}
                    className="p-1.5 text-[#8A2C2C] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Audit Log */}
      <section className="bg-white border border-[#EAEAEA] p-5 space-y-3">
        <h3 className="font-serif text-lg text-[#111111]">
          Staff Audit Trail ({auditLogs.length})
        </h3>
        <div className="max-h-72 overflow-y-auto divide-y divide-[#EAEAEA] text-xs">
          {auditLogs.map((log) => (
            <div key={log.id} className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1">
              <div>
                <span className="font-mono text-[#111111] font-medium">
                  {log.action}
                </span>{' '}
                — <span className="text-[#555555]">{log.details}</span>
              </div>
              <span className="font-mono text-[10.5px] text-[#888888] shrink-0">
                {log.actorName} ·{' '}
                {new Date(log.createdAt).toLocaleString('en-IN')}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
