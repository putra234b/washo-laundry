# WASHŌ LAUNDRY — Security Specification & Threat Model

## 1. Data Invariants
1. **Identity & Ownership**: Every `orders`, `users`, `idempotency_keys`, and `inquiries` document belongs to an authenticated, email-verified user (`request.auth.token.email_verified == true`), with `customerId == request.auth.uid` (or `uid == request.auth.uid`).
2. **PII Isolation**: Customer PII (`customerName`, `customerEmail`, `customerPhone`, `pickupAddress`, `postalCode`) resides strictly in `/orders/{orderId}` and `/users/{userId}` and is never readable by non-owners or unauthenticated callers. Public order lookup uses `/order_tracking/{trackingCode}` (`allow list: if false` for non-admins, `allow get` only by exact tracking code) containing zero PII.
3. **Atomicity & Duplicate Prevention**: Creating an order in `/orders/{orderId}` requires atomic batch creation of `/order_tracking/{orderCode}` and `/idempotency_keys/{idempotencyKey}` enforced via `existsAfter()`.
4. **State Machine Integrity & Terminal Locking**: Customers can only create orders in `status == 'pending'` and can only transition from `pending` to `cancelled`. Completed or cancelled orders are locked against non-admin mutations. Only verified admins (`isAdmin()`) can advance fulfillment stages or adjust billing.
5. **Privilege Escalation Prevention**: Admin privileges are verified strictly via `/admins/{request.auth.uid}` or verified bootstrap email (`apcreative1503@gmail.com` with `email_verified == true`), never via client claims or user profile fields.
6. **Temporal Integrity**: All `createdAt` and `updatedAt` timestamps must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Spoofing**: Admin email claim with `email_verified: false` attempting admin write -> `PERMISSION_DENIED`.
2. **Customer Shadow Field Injection**: Order creation containing undeclared field `isAdminOverride: true` -> `PERMISSION_DENIED` (`hasOnly()` gate).
3. **Identity Spoofing on Order Creation**: User A creating `/orders/{id}` with `customerId: "user_B"` -> `PERMISSION_DENIED`.
4. **Orphaned Order Creation (Missing Tracking Mirror)**: Creating `/orders/{id}` outside an atomic batch without `/order_tracking/{orderCode}` -> `PERMISSION_DENIED` (`existsAfter` gate).
5. **Duplicate Submission Replay**: Reusing an existing `idempotencyKey` -> `PERMISSION_DENIED` (`idempotency_keys` create fails on existing doc).
6. **State Shortcutting**: Customer creating an order directly with `status: "completed"` or `paymentStatus: "paid"` -> `PERMISSION_DENIED`.
7. **Post-Pickup Customer Cancellation**: Customer attempting to cancel an order already in `in_wash` state -> `PERMISSION_DENIED`.
8. **Customer Pricing Tampering**: Customer updating `totalCents` or `subtotalCents` on an existing order -> `PERMISSION_DENIED` (`affectedKeys().hasOnly(['status', 'timeline', 'updatedAt'])`).
9. **Public Tracking Enumeration**: Anonymous or non-admin user calling `list` on `/order_tracking` -> `PERMISSION_DENIED`.
10. **PII Scraping via Order List**: User A querying `/orders` without `where('customerId', '==', uid)` -> `PERMISSION_DENIED`.
11. **Path Variable ID Poisoning**: Creating `/orders/../../etc/passwd` or 500-char ID -> `PERMISSION_DENIED` (`isValidId()` gate).
12. **Audit Log Tampering**: Operator or customer attempting `update` or `delete` on `/audit_logs/{logId}` -> `PERMISSION_DENIED`.

## 3. Red Team Audit Status
- Shadow Update Test: PASS (strict `keys().hasAll` + `keys().hasOnly` on create, `affectedKeys().hasOnly` on every update branch).
- Email Spoofing Test: PASS (`request.auth.token.email_verified == true` mandated on all verified user and bootstrap admin checks).
- PII Blanket Test: PASS (`/orders`, `/users`, `/inquiries` restrict `get` and `list` to owner or admin; `/order_tracking` holds zero PII and disables `list` for non-admins).
- Query Trust Test: PASS (every `allow list` explicitly validates `resource.data.customerId == request.auth.uid || isAdmin()`).
- Value & ID Poisoning Test: PASS (`isValidId()` + `.size()` checks on every string/list + `isValid[Entity]()` wrapping every `create` and `update`).
