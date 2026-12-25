# ALFY HOMES — Security Specification (Phase 0)

## 1. Roles & Trust Boundaries
- **Public / Unauthenticated Storefront Visitors & Customers**
  - Can read public catalogue extensions (`customFabrics`, `fabricOverrides`, `taxonomy`).
  - Can submit (`create` only) new enquiries (`customerRequests`), swatch orders (`swatchRequests`), and measurement bookings (`bookings`) strictly with initial `status: 'New'`, neutral priority/payment defaults, zero assigned staff, and `createdAt == request.time`.
  - Cannot `get`, `list`, `update`, or `delete` any `customerRequests`, `internal` notes/logs, `swatchRequests`, `bookings`, `staffMembers`, `staffInvites`, or `staffAuditLogs`.
- **Authenticated Non-Staff Google Users**
  - Have no elevated access unless an Admin has created an active invite for their **verified** Google email or they are the bootstrapped Owner (`alfyhomes.in@gmail.com` with `email_verified == true`).
  - Allowed at most to `list`/`get` a matching active `staffInvites` doc for their verified email and create their own `staffMembers/{uid}` record strictly matching that invite's exact `role` and permission flags.
- **Verified Staff (`role == 'STAFF' && active == true`)**
  - Reads/updates only `customerRequests` assigned to `request.auth.uid` (unless Admin explicitly grants `canViewAllRequests == true`), plus internal notes/history/contact logs on those permitted requests.
  - Reads/updates `swatchRequests` when assigned or granted `canManageSwatches == true`.
  - Cannot create/edit/disable staff accounts or read `staffAuditLogs`.
  - Cannot modify `assignedStaffUid` to reassign someone else's requests or alter immutable fields (`createdAt`, `requestCode`).
- **Administrator (`alfyhomes.in@gmail.com` verified OR `staffMembers/{uid}.role == 'ADMIN' && active == true`)**
  - Full read/write management of `customerRequests`, `swatchRequests`, `bookings`, `orders`, `consultancyBookings`, `staffInvites`, `staffMembers`, `customFabrics`, `fabricOverrides`, `taxonomy`, and read/append access to `staffAuditLogs`.
- **Authenticated Order Customers (`orders/{orderId}.customerUid == request.auth.uid`)**
  - Can read their own placed `orders` and cancel (`status: 'Cancelled'`) or edit curtain lining fields (`items`, `roomsSummary`, `updatedAt`) strictly while `existing().status == 'Placed'`.
  - Cannot modify `subtotal`, `status` (except `Placed -> Cancelled`), `customerUid`, `orderCode`, `assignedStaffUid`, or alter item/room list lengths (`items.size()`, `roomsSummary.size()`), and lose lining/cancel edit rights immediately once an order moves past `Placed`.

## 2. Data Invariants
1. Internal staff notes, contact logs, and request status timelines live inside `customerRequests/{requestId}/internal/{entryId}` and are strictly unreadable/unwritable by non-staff users.
2. Client timestamps on created operational records and audit logs must match `request.time`; `createdAt` is immutable on update.
3. No client-supplied admin/staff role or permission field is trusted outside verified Admin writes or exact equality matching against an active, verified-email `staffInvites` document.
4. All email-based checks enforce `request.auth.token.email_verified == true`.
5. No broad catch-all read/write rules; default deny catch-all `match /{document=**} { allow read, write: if false; }`.
6. Order line-item curtain lining edits (`items`, `roomsSummary`, `updatedAt`) are restricted to `existing().status == 'Placed'`, keep `status`, `subtotal`, `items.size()`, and `roomsSummary.size()` invariant, and are locked permanently once confirmed.

## 3. Dirty Dozen Attack Scenarios (Must All Fail in Rules)
1. Unauthenticated `list` or `get` on `customerRequests`, `swatchRequests`, `bookings`, `orders`, `staffMembers`, `staffAuditLogs`.
2. Customer attempting to `create` `customerRequests` or `orders` with pre-assigned status or `assignedStaffUid: 'admin'` or backdated `createdAt`.
3. Customer or non-staff signed-in user attempting to read `customerRequests/{id}/internal/{entryId}`.
4. Signed-in user with unverified email claiming `staffMembers/{uid}` or claiming Admin privilege.
5. Invited staff attempting privilege escalation during claim (`role: 'ADMIN'` when invite specifies `'STAFF'`).
6. Deactivated staff (`active: false`) reading or modifying requests or orders.
7. Non-authorized `STAFF` reading an unassigned `customerRequests/{id}` document when `canViewAllRequests == false`.
8. `STAFF` overwriting `createdAt`, `requestCode`, `orderCode`, `subtotal`, or editing curtain lining after an order is `Confirmed`.
9. `STAFF` tampering with or deleting existing immutable entries in `customerRequests/{id}/internal/{entryId}` or `staffAuditLogs/{logId}`.
10. Anonymous or standard user attempting to write `customFabrics`, `fabricOverrides`, or `taxonomy`.
11. Customer attempting to edit another customer's `orders/{orderId}` (`customerUid != request.auth.uid`), edit an order whose `status != 'Placed'`, or change `subtotal` / append/delete `items` during a lining update.
12. Customer attempting a Shadow Update (`quotedAmount`, ghost keys, or status jump `Placed -> Confirmed`) alongside a lining edit on `orders/{orderId}`.

