# Production Deployment & Operations Guide

## 1. Environment Variables
Before deploying, set strong secrets in `.env` (never commit `.env`):
- `DATABASE_URL` — PostgreSQL connection string
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` — minimum 32-character random secrets
- `PAYMENT_WEBHOOK_SECRET` — HMAC-SHA256 secret for payment provider callbacks
- `CORS_ORIGIN` — exact frontend origin URL

## 2. Database Migrations
```bash
npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
```

## 3. Containerized Deployment
```bash
docker compose -f docker-compose.prod.yml up --build -d
```

## 4. Health & Readiness Checks
- API Health: `GET /api/v1/health` (reports `ok` or `degraded` with database connectivity)
- Module Registry: `GET /api/v1/system/modules`
