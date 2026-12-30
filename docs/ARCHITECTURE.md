# FixIt Campus — Architecture

## 1. Overview
FixIt Campus is a full-stack monorepo web application for reporting, prioritizing, assigning, resolving, and tracking university campus maintenance incidents.

- **Database:** MongoDB (single-node replica set `rs0` in Docker Compose for local transactions; also compatible with MongoDB Atlas).
- **Backend:** NestJS + TypeScript + Mongoose + JWT/Passport + Swagger + Socket.IO + Schedule + Multer.
- **Frontend:** React + TypeScript + Vite + Tailwind CSS + shadcn/ui + React Router + TanStack Query + React Hook Form + Zod + Recharts + Socket.IO client + Sonner.
- **UI Language:** French (code, API routes, comments, and technical identifiers in English).

## 2. Monorepo Structure
```text
campus/
├── backend/
│   ├── src/
│   │   ├── common/          # guards, decorators, filters, pipes, enums, dto, interfaces
│   │   ├── auth/            # register, login, refresh, logout, JWT strategies
│   │   ├── users/           # profile, admin CRUD, role & active toggles
│   │   ├── buildings/       # CRUD + soft-archive
│   │   ├── rooms/           # CRUD + building filter + criticality
│   │   ├── equipment/       # CRUD + QR endpoint + at-risk detection
│   │   ├── categories/      # CRUD + severity + requiredSpecialty
│   │   ├── tickets/         # lifecycle state machine, priority, duplicates, SLA
│   │   ├── comments/        # ticket comments
│   │   ├── interventions/   # technician work logs
│   │   ├── ratings/         # unique post-resolution rating
│   │   ├── notifications/   # Mongo persistence + Socket.IO gateway
│   │   ├── stats/           # overview, by-building, sla, technicians
│   │   ├── scheduler/       # cron every 15m for SLA escalation
│   │   ├── files/           # secure image upload & authorized download
│   │   ├── audit/           # immutable admin AuditLog
│   │   └── database/        # seed script
│   └── test/                # Jest e2e tests
├── frontend/
│   ├── src/
│   │   ├── components/      # ui, layout, common, tickets, dashboard
│   │   ├── pages/           # public, auth, user, technician, manager, admin
│   │   ├── layouts/         # PublicLayout, AppLayout
│   │   ├── routes/          # ProtectedRoute, RoleRoute, router config
│   │   ├── services/        # axios instance + API modules + socket client
│   │   ├── hooks/           # TanStack Query hooks & utilities
│   │   ├── context/         # AuthContext, ThemeContext, SocketContext
│   │   ├── schemas/         # Zod validation schemas
│   │   ├── types/           # Shared TypeScript interfaces/enums
│   │   └── utils/           # formatters, badges, priority explanations
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── API.md
│   ├── INSTALLATION.md
│   ├── USER_GUIDE.md
│   ├── DEMO.md
│   └── PROGRESS.md
├── docker-compose.yml
├── README.md
└── .gitignore
```

## 3. Security Architecture
- **Passwords:** `bcrypt` hashing (10 rounds); `passwordHash` and `refreshTokenHash` excluded from responses (`select: false` + serialization).
- **Tokens:**
  - Access token: JWT signed with `JWT_SECRET`, `15m` expiry, sent via `Authorization: Bearer <token>`.
  - Refresh token: JWT signed with `JWT_REFRESH_SECRET`, `7d` expiry, stored in `HttpOnly`, `SameSite=Lax` cookie, hashed in MongoDB, rotated on every `/auth/refresh`, revoked on `/auth/logout`.
- **Guards:** Global `JwtAuthGuard` + `RolesGuard` with `@Public()` and `@Roles(...)` decorators.
- **Database-sourced authorization:** On every authenticated request, the user's current `role` and `isActive` status are loaded from MongoDB so deactivated or demoted users lose access immediately.
- **Hardening:** Helmet, strict CORS with credentials (`FRONTEND_URL`), `@nestjs/throttler` (stricter limits on `/auth/*`), global `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`, global exception filter.
- **Uploads:** Multer memory/disk validation checking magic bytes (JPEG, PNG, WebP), max size, max count per ticket, UUID filenames, and authorized streaming endpoint (`GET /api/files/:attachmentId`).
- **WebSockets:** Socket.IO handshake verifies the JWT access token, checks `isActive`, and joins the user to room `user:<userId>` so events are delivered exclusively to recipients.

## 4. Core Business Rules
- **Atomic ticket references:** `counters` collection using `findOneAndUpdate({ _id: 'ticket-YYYY' }, { $inc: { seq: 1 } }, { upsert: true, new: true })` → `FIX-YYYY-NNNN`.
- **Transactions:** Lifecycle transitions write the `Ticket` update and `TicketHistory` document inside a MongoDB session/transaction (requires replica set `rs0` or Atlas).
- **Priority formula:** pure function `calculatePriority(categorySeverity, roomCriticality, similarReportsCount, isCriticalEquipment)`.
- **Duplicate detection:** matches open masters (`OPEN`, `ASSIGNED`, `IN_PROGRESS`) by `equipmentId` first, then `roomId + categoryId`. Duplicates never chain, never self-reference, and cannot transition independently.
- **SLA:** `CRITICAL` 4h, `HIGH` 24h, `MEDIUM` 72h, `LOW` 7d. Cron runs every 15 minutes; flags overdue tickets and notifies managers once for `CRITICAL`/`HIGH`.
