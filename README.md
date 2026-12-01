# Digital Equb & Edir Management System

A secure, mobile-first, multi-organization full-stack platform for managing traditional **Equb** (rotating savings) and **Edir** (community mutual-support) groups.

## Monorepo Architecture

```text
digital-edir-equb/
├── apps/
│   ├── api/            # Express + TypeScript + Prisma + PostgreSQL REST API
│   └── web/            # Next.js (App Router) + React + Tailwind CSS frontend
├── packages/
│   └── shared/         # Shared TypeScript types, RBAC permissions, error codes, Zod validators
├── docs/               # Architecture and module documentation
├── docker-compose.yml  # Local PostgreSQL database service
└── .env.example        # Environment variable template
```

## Quick Start

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment**:
   ```bash
   cp .env.example .env
   ```

3. **Start PostgreSQL (optional for local DB)**:
   ```bash
   docker compose up -d
   ```

4. **Generate Prisma client & run migrations**:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

5. **Run development servers**:
   ```bash
   npm run dev
   ```
   - Web UI: `http://localhost:3000`
   - API Health: `http://localhost:4000/api/v1/health`

## Verification Commands

```bash
npm run typecheck
npm run build
npm test
```

## Development Roadmap (12 Modules)

1. **Project Foundation** *(Active)*
2. **Authentication and User Management** *(Active)*
3. **Organization Management** *(Active)*
4. **Member Dashboard** *(Active)*
5. **Equb Administration** *(Active)*
6. **Edir Administration** *(Active)*
7. **Treasurer and Finance** *(Active)*
8. **Secretary and Communication** *(Active)*
9. **Notifications and Payment Integration** *(Active)*
10. **Reports and Analytics** *(Active)*
11. **Super Admin Dashboard** *(Active)*
12. **Testing and Deployment** *(Active)*
