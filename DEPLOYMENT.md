# WASHŌ LAUNDRY — Production Deployment & Operations Guide

## 1. Architecture Overview
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 SPA served via Vite (`dev`) or prebuilt static bundle (`dist/` in production).
- **Backend API (`server.ts`)**: Express server running on port `3000` with security headers, sliding-window IP rate limiting, Zod schema validation, authoritative pricing calculation (`/api/orders/quote`), service coverage verification (`/api/service-areas/check`), and Firebase ID token verification (`/api/auth/verify`).
- **Database & Auth**: Google Firebase Authentication (verified Google sign-in) and Cloud Firestore Enterprise Edition using `firebase-applet-config.json` and hardened `firestore.rules`.

## 2. Environment Separation
- **Development**: `NODE_ENV=development` (`npm run dev` via `tsx server.ts` mounting Vite middleware).
- **Production**: Build frontend assets with `npm run build`, then run `NODE_ENV=production npm start`.
- **Secrets**: Keep `GEMINI_API_KEY` and `APP_URL` configured via platform environment secrets. Never commit `.env` or expose private secrets with `VITE_` prefixes.

## 3. Database Security & Schema Governance
- Schema contract is defined in `firebase-blueprint.json` and synchronized with `shared/domain.ts` and `firestore.rules`.
- Security rules enforce:
  - Default-deny catch-all (`match /{document=**}`).
  - Email verification (`email_verified == true`) for all customer and admin writes.
  - Owner-only PII access on `/users/{userId}` and `/orders/{orderId}`.
  - Non-PII single-doc lookup on `/order_tracking/{trackingCode}` (`allow list` restricted to admins).
  - Atomic batch creation of `orders`, `order_tracking`, and `idempotency_keys` (`existsAfter`) to prevent duplicate submissions and orphaned records.
  - Immutable `/audit_logs` for every administrative mutation.
- Lint rules before any deployment: `npx eslint firestore.rules`.

## 4. Backup, Recovery & Rollback
- **JSON Backup Export**: Verified administrators can export live Firestore operational collections (`orders`, `services`, `inquiries`, `audit_logs`) directly from the **Operations -> System & Backups** tab as timestamped JSON snapshots without interrupting active traffic.
- **Database Protection**: Orders, users, inquiries, and audit logs explicitly forbid client-side deletion (`allow delete: if false`) to protect production records from accidental erasure.
- **Rollback Procedure**:
  1. Keep previous `firestore.rules` and `dist/` artifacts tagged by release version.
  2. To revert security rules, restore the prior `firestore.rules` file, verify with `npx eslint firestore.rules`, and redeploy via Firebase CLI (`firebase deploy --only firestore:rules`) or platform DeployRules RPC.
  3. To revert application code, redeploy the prior container image/tag and verify `/api/health` returns `200 OK`.

## 5. Known Infrastructure Considerations (Starter Tier)
- In Starter Tier environments without custom Cloud IAM grants, server-side Firestore mutations via `firebase-admin` are intentionally avoided; all persistent Firestore reads/writes execute through the Firebase client SDK gated by zero-trust `firestore.rules`, while `server.ts` performs stateless validation, rate-limited pricing quotes, and `verifyIdToken` checks.
- Capacity figures are not claimed without dedicated load testing against the target production quota tier.
