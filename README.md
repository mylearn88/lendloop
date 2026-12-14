# LendLoop — Neighbourhood Tool-Lending Board

Borrow what you need. Lend what you don't.

LendLoop is a full-stack take-home application: neighbours list tools, request borrows for a date range, approve or decline incoming requests, mark loans returned, and receive automated request/overdue notifications. It is built with **Next.js (App Router) + TypeScript + Tailwind CSS**, **Clerk** authentication, **Convex** as the backend/database, and **n8n** for automation.

> Status: codebase complete locally. Live Clerk/Convex/Vercel/GitHub setup requires the owner's accounts and keys (see "Blockers / owner setup"). Without keys the app runs in a clearly labelled **demo mode** with sample data so reviewers can still click through every screen. Nothing has been submitted anywhere.

## Features

- Public catalogue showing **name, category, and availability only** — no owner identity or description leakage.
- Sign-in call to action; authenticated dashboard with:
  - Borrow from neighbours (date-range request form with validation)
  - My listings (create / edit / remove)
  - My requests (mark returned)
  - Incoming requests (approve / decline / mark returned)
- Admin view: all loans, mark/remove **Trusted Lender** status. Admins can also remove any listing.
- Server-enforced RBAC and booking rules in Convex (see below).
- n8n automation: request-event notifications and daily overdue reminders, both HMAC-signed and idempotent.
- Loading, empty, success, and error states throughout; responsive mobile/tablet/desktop layouts.

## Architecture

```
Browser (Next.js App Router, TypeScript, Tailwind)
  -> Clerk (authentication, session)
  -> Convex (schema, queries/mutations with auth + RBAC, signed HTTP endpoints)
  -> n8n (request-notification webhook; daily overdue-reminder schedule)
  -> Notification channel (mock log by default; email/Slack/Discord pluggable)
```

- `app/` — routes: home/public catalogue, `/dashboard`, `/admin`, `/sign-in`, `/sign-up`.
- `components/` — UI: header/auth controls, catalogue, dashboard, admin panel, tool form, request list, state components.
- `lib/domain.ts` — pure business logic shared by UI, Convex, and tests: categories, validation, date overlap, booking conflicts, status state machine, RBAC predicates, public projection.
- `lib/webhook.ts` — HMAC sign/verify, timestamp window, signed headers, minimal event payload, reminder idempotency keys.
- `convex/` — schema, users, tools, requests, notifications action, signed HTTP endpoints, demo seed.
- `n8n/` — exported workflow JSON (no secrets/credentials).
- `tests/` — Vitest unit/logic tests that run without any accounts.

Convex functions use the generic builders from `convex/server` so the project typechecks before a deployment exists. After `npx convex dev` generates `convex/_generated`, imports can be switched to the generated `api`/`server` helpers for stronger typing with no logic changes.

## Data model (Convex)

| Table | Fields | Indexes |
|---|---|---|
| `users` | clerkId, email, displayName, role (`admin`/`user`), trustedLender, createdAt | by_clerk_id |
| `tools` | ownerId, name, category, condition, description, status (`available`/`on_loan`/`removed`), timestamps | by_owner, by_status, by_category |
| `borrowRequests` | toolId, borrowerId, ownerId, startDate, endDate, status, createdAt, decidedAt, returnedAt, reminderSentAt, lastEventKey | by_tool, by_borrower, by_owner, by_status, by_status_end |
| `auditLog` | actorId, action, entityType, entityId, metadata, createdAt | by_entity |
| `processedEvents` | eventKey, kind, processedAt | by_event_key |

## RBAC matrix (enforced server-side in every Convex function)

| Action | Public | Signed-in user | Tool owner | Borrower | Admin |
|---|---|---|---|---|---|
| View public catalogue (name/category/availability) | ✅ | ✅ | ✅ | ✅ | ✅ |
| View member catalogue + request borrow | ❌ | ✅ (not own tool) | — | ✅ | ✅ |
| Create listing | ❌ | ✅ | ✅ | ✅ | ✅ |
| Edit listing | ❌ | own only | ✅ | ❌ | ❌ (owner only) |
| Remove listing | ❌ | own only | ✅ | ❌ | ✅ any |
| Approve / decline request | ❌ | ❌ | ✅ | ❌ | ❌ |
| Mark returned | ❌ | ❌ | ✅ | ✅ | ❌ |
| View all loans | ❌ | ❌ | ❌ | ❌ | ✅ |
| Mark Trusted Lender | ❌ | ❌ | ❌ | ❌ | ✅ |
| Seed demo tools | ❌ | ❌ | ❌ | ❌ | ✅ |

Identity and role always come from the verified Clerk identity plus the server-side `users` record. Client-sent IDs or role flags are never trusted. The first signed-in user is **not** auto-admin; promote admins manually in the Convex dashboard by setting `role: "admin"`.

## Booking rules and state machine

- Dates must be `yyyy-mm-dd`, end on/after start, start not in the past, maximum 30 days.
- No self-borrowing. No duplicate pending request for the same tool/dates.
- Overlap is checked at request creation **and rechecked inside the approval mutation**, so concurrent approvals cannot double-book a tool. Only `approved`/`overdue` loans block dates.
- Status transitions: `pending → approved | declined`, `approved → returned | overdue`, `overdue → returned`. All other transitions are rejected server-side.
- Removing a tool with an active loan is rejected. Removal is a soft delete for auditability.
- Every create/update/remove/decide/return/admin action writes an audit-log entry.

## Webhook security (Convex ↔ n8n)

- Payloads are minimal: event ID, type, request ID, tool name, status, recipient user ID, timestamp. No emails or contact details.
- Signed as `HMAC-SHA256(secret, "${timestamp}.${rawBody}")`, sent in `x-lendloop-signature` with `x-lendloop-timestamp` and `x-lendloop-event-id`.
- Receivers verify the signature with a timing-safe comparison, reject timestamps outside a 5-minute window (replay protection), and dedupe by event ID.
- Overdue reminder write-backs use a stable `overdue-reminder:{requestId}:{day}` idempotency key stored in `processedEvents`, so retries never duplicate reminders.
- Senders retry up to 3 times with backoff. The n8n workflows include verification, dedupe, mock notification, and error-logging nodes.
- Secrets live only in environment variables / n8n credentials. Exported workflow JSON contains no secrets.

Endpoints (Convex HTTP actions):
- `POST /n8n/overdue` — signed; returns minimal overdue-loan list with reminder keys.
- `POST /n8n/reminder-sent` — signed; records a reminder idempotently and marks the loan overdue if needed.

## Local setup

Prerequisites: Node.js 20+, npm. Docker only for local n8n.

```bash
npm install
cp .env.example .env.local   # fill in keys when available; demo mode works without them
npm run dev                  # http://localhost:3000
```

Quality checks (no accounts needed):

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

### Clerk setup (owner account required)

1. Create a Clerk application; copy the publishable and secret keys into `.env.local`.
2. In Clerk, create a JWT template named **`convex`** (Convex integration) and note the Frontend API / issuer URL.
3. Set `CLERK_JWT_ISSUER_DOMAIN` in the Convex environment to that issuer URL (`convex/auth.config.ts` reads it).

### Convex setup (owner account required)

```bash
npx convex dev        # creates/links a deployment, writes NEXT_PUBLIC_CONVEX_URL, generates convex/_generated
npx convex env set CLERK_JWT_ISSUER_DOMAIN <clerk-issuer-url>
npx convex env set WEBHOOK_HMAC_SECRET <long-random-secret>
npx convex env set N8N_WEBHOOK_BASE_URL <n8n-base-url-reachable-from-convex>
```

Then sign in once (creates your `users` record), promote yourself to admin in the Convex dashboard (`users.role = "admin"`), and optionally run the `seed:seedDemoTools` mutation for demo listings.

### n8n setup

```bash
# .env (local only, never commit): WEBHOOK_HMAC_SECRET=...  CONVEX_SITE_URL=https://<deployment>.convex.site
docker compose up -d   # http://localhost:5678
```

Import `n8n/request-notification.workflow.json` and `n8n/overdue-reminders.workflow.json`, set the same `WEBHOOK_HMAC_SECRET` and `CONVEX_SITE_URL` in the n8n environment, and activate both workflows. Notification nodes are mock logs by design; replace them with email/Slack/Discord nodes once a channel is approved.

Note: Convex cloud actions cannot reach `localhost` n8n. For live notifications, n8n must be reachable from the internet (hosted n8n or a tunnel) with the webhook secured by the HMAC checks above.

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local`, Vercel | Clerk frontend key |
| `CLERK_SECRET_KEY` | `.env.local`, Vercel | Clerk backend key (secret) |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` / `SIGN_UP_URL` | `.env.local` | Auth routes |
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local`, Vercel | Convex deployment URL |
| `CONVEX_DEPLOYMENT` | `.env.local` | Set by `npx convex dev` |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex env | Clerk issuer for Convex auth |
| `WEBHOOK_HMAC_SECRET` | Convex env, n8n env, `.env.local` | Shared webhook signing secret |
| `N8N_WEBHOOK_BASE_URL` | Convex env | n8n base URL for request events |
| `CONVEX_SITE_URL` | n8n env | Convex HTTP-actions base URL (`*.convex.site`) |

## Deployment (Vercel + Convex)

1. Create the Convex production deployment (`npx convex deploy`) and set its env vars as above.
2. Create the Clerk production instance and JWT template; update `CLERK_JWT_ISSUER_DOMAIN` in Convex prod.
3. Import the GitHub repo into Vercel; set the Clerk/Convex env vars; deploy.
4. Host n8n somewhere reachable (or keep notifications mocked), import workflows, set env vars, activate.
5. Smoke-test live: sign up, sync profile, list a tool, second account requests it, approve, return, admin view, webhook delivery.

## Testing

Vitest covers the logic that must never regress and runs without accounts:

- Date-range validation and inclusive overlap; only approved/overdue loans block bookings.
- Status state machine valid/invalid transitions.
- Tool-input validation; public projection leaks no owner/description.
- RBAC predicates mirrored by the Convex functions.
- Webhook HMAC accept/tamper/wrong-secret/stale-timestamp, signed headers, reminder-key stability.

Manual live checks still required after account setup: two-user borrow flow, admin promotion, Clerk↔Convex auth, n8n webhook round-trip.

## Security and data-minimisation decisions

- Least data everywhere: public catalogue and webhook payloads carry the minimum fields.
- Server-side authorization and validation on every protected Convex function; UI checks are convenience only.
- Soft deletes plus audit log for accountability without exposing history to users.
- Timing-safe HMAC verification, timestamp windows, event-ID dedupe, idempotent write-backs.
- No secrets in code, workflow exports, or this README; `.gitignore` covers env files and keys.
- Demo mode is clearly labelled and never presented as live data.

## Production-readiness note

Before real users: add rate limiting/abuse controls on mutations and HTTP endpoints, email/notification delivery with unsubscribe handling, image uploads with scanning, pagination for large catalogues, backup/export policy, monitoring/alerting on webhook failures, privacy policy and data-deletion flow, and end-to-end tests against a staging Convex deployment. Consider Convex scheduled functions as a backup overdue sweep if n8n is down.

## Known limitations

- Live auth/data/automation need owner-created Clerk, Convex, and (for deployment) Vercel/GitHub accounts.
- Notification delivery is a mock log until a channel is approved.
- No payments, chat, maps, ratings, or image uploads — deliberately out of scope.
- Catalogue queries collect full tables; fine for take-home scale, paginate for production.

## Blockers / owner setup

1. Clerk account + application + `convex` JWT template; provide publishable/secret keys via `.env.local` (never in chat).
2. Convex account + `npx convex dev` deployment; set Convex env vars listed above.
3. Decide GitHub repo visibility (public vs private with reviewer access) and push.
4. Decide Vercel deployment and n8n hosting (local Docker vs hosted) plus notification channel.
5. Approve the final submission packet before anything is sent to the employer.
