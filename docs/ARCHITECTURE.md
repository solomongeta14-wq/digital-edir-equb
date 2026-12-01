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
