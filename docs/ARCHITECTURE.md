# System Architecture — Module 1 Foundation

## 1. Design Principles
- **Server-Enforced Security**: Permissions and validation live in `@equb-edir/shared` and `apps/api` middleware (`Helmet`, `CORS`, `rate-limit`, `validateRequest`).
- **Low-Bandwidth & Mobile-First**: Frontend API client enforces request timeouts (`8000ms`), clear offline/retry states, and minimal payload overhead.
- **Internationalization Ready**: English (`en`) and Amharic (`am`) dictionaries are wired from the foundation up.

## 2. Database Foundation (`apps/api/prisma/schema.prisma`)
- `User`: Core identity record with `SystemRole` (`USER`, `SUPER_ADMIN`) and `preferredLocale`.
- `Organization`: Multi-tenant container for `EQUB` or `EDIR` groups with currency and visibility flags.
- `Membership`: Links users to organizations with `OrganizationRole` (`ADMIN`, `TREASURER`, `SECRETARY`, `MEMBER`) and `MembershipStatus` (`PENDING`, `ACTIVE`, `SUSPENDED`, `LEFT`).
- `AuditLog`: Immutable event log for security-sensitive actions.

## 3. API Conventions
- Versioned prefix: `/api/v1`
- Correlation header: `X-Request-Id` on every request and response.
- Uniform response envelope:
  - Success: `{ success: true, data, meta?, message?, timestamp }`
  - Error: `{ success: false, error: { code, message, details? }, requestId?, timestamp }`

## 4. Module 2: Authentication & User Management
- **Authentication**: Email or Ethiopian phone + bcrypt-hashed password, issuing short-lived JWT access tokens (`15m`) and rotating refresh tokens (`7d`) backed by `Session` records.
- **Reuse Detection**: Presenting a previously rotated or revoked refresh token immediately revokes all active sessions for that user.
- **Endpoints (`/api/v1/auth` & `/api/v1/users`)**:
  - `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`
  - `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET /auth/me`
  - `PATCH /users/me`, `POST /users/me/change-password`, `GET /users/me/sessions`, `DELETE /users/me/sessions/:id`
  - `GET /users`, `PATCH /users/:id/status` (`SUPER_ADMIN` only)

## 5. Module 3: Organization Management
- **Multi-Tenant Equb & Edir Groups**: Public discovery (`GET /organizations/discover`), personal memberships (`GET /organizations/mine`), private group access protection, and versioned rules (`rulesVersion`).
- **Invitations & Join Requests**: Expiring, usage-capped invitation codes (`POST /organizations/:id/invitations`, `POST /organizations/join-by-code`) and admin-reviewed join requests (`POST /organizations/:id/join-requests`, `PATCH /organizations/:id/join-requests/:requestId`).
- **Privacy & Safeguards**: Non-admin members cannot view other members' private email/phone fields; the last active administrator cannot be demoted or leave without assigning another admin.

## 6. Module 4: Member Dashboard
- **Personal Portal (`/api/v1/member`)**: Aggregates active/pending memberships, outstanding obligations by organization and currency, published Equb payouts, member-visible Edir events, recent transactions, and unread notifications.
- **Payment Evidence & Receipts**: Members submit payment evidence with duplicate-reference conflict detection (`409 CONFLICT`), cannot alter `CONFIRMED`/`WAIVED` obligations, and can open receipts only for their own `CONFIRMED` payments.
- **Edir Privacy**: Support requests are scoped strictly to the submitting member (`userId`) and never exposed to other members.

## 7. Module 5: Equb Administration
- **Scoped Equb Admin Console (`/api/v1/equb/:orgId`)**: Enforces `ADMIN`/`TREASURER` RBAC (`ORG_UPDATE`, `FINANCE_VERIFY_PAYMENT`, `EQUB_MANAGE_LOTTERY`).
- **Cycles & Obligations**: Creates numbered cycles and generates one `ContributionObligation` per active member with unique `(cycleId, userId)` protection.
- **Verification & Auditable Lottery**: Approves/rejects payment submissions (mandatory rejection reason, receipt generation on confirm) and runs cryptographically uniform lottery draws (`crypto.randomInt`) recording eligible snapshots, operator, witnesses, and published payouts without duplicate cycle posting.

## 8. Modules 6–12: Edir, Finance, Communication, Webhooks, Reports, Super Admin & Deployment
- **Module 6 (Edir Admin `/api/v1/edir/:orgId`)**: Household registration, community events, and support request review/distribution with anti-double-distribution guards (`409 CONFLICT`).
- **Module 7 (Treasurer & Finance `/api/v1/finance/:orgId`)**: Immutable `LedgerTransaction` entries (`Decimal(14,2)`), idempotency keys, linked `REVERSAL` entries with mandatory reason, and reconciliation math.
- **Module 8 (Secretary & Communication `/api/v1/communication/:orgId`)**: Audience-scoped announcements (`ALL_MEMBERS` vs `LEADERSHIP_ONLY`) and meeting minutes.
- **Module 9 (Payment Integration `/api/v1/payments`)**: Payment intent lifecycle, HMAC-SHA256 webhook verification with replay protection, and user notification preferences.
- **Module 10 (Reports `/api/v1/reports/:orgId`)**: Financial summary and audit-logged CSV ledger export.
- **Module 11 (Super Admin `/api/v1/admin`)**: Organization verification workflow, support tickets, and platform audit trail.
- **Module 12 (Deployment)**: Multi-stage Dockerfiles (`Dockerfile.api`, `Dockerfile.web`), `docker-compose.prod.yml`, and `docs/DEPLOYMENT.md`.
