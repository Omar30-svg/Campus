# FixIt Campus — Progress Log

## Environment Check (2026-12-24)
- **Node.js:** `v26.14.0`
- **npm:** `11.21.3`
- **Git:** `2.56.1.windows.2`
- **Docker:** Not installed in PATH on this machine
- **Local MongoDB (`mongod`/`mongosh`):** Not installed in PATH on this machine
- **Impact:** We will still generate `docker-compose.yml` configured with a single-node replica set `rs0`. To run MongoDB locally or execute E2E tests against a real replica set without Docker, install Docker Desktop, provide a MongoDB Atlas URI in `backend/.env`, or use `mongodb-memory-server` (`MongoMemoryReplSet`) for automated E2E tests if desired.

## Phases
- [x] **Phase 1 — Analysis & Plan** (2026-12-24)
  - Workspace inspected (empty monorepo root).
  - Environment checked.
  - Created `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, and `docs/PROGRESS.md`.
- [x] **Phase 2 — Foundation** (2026-12-24)
  - Created `docker-compose.yml` (MongoDB 7 single-node replica set `rs0`) and `.gitignore`.
  - Note: skipped Git initialization per user request.
  - Scaffolded `backend/` (NestJS 10, Mongoose 8, Swagger, Helmet, CORS, cookie-parser, Throttler, ValidationPipe, HttpExceptionFilter, Joi env validation, `/api/health`, ESLint, Prettier, Jest).
  - Scaffolded `frontend/` (React 18, Vite 6, TypeScript, Tailwind CSS with deep navy + teal theme & dark mode, React Router, TanStack Query, Sonner, ESLint, Prettier).
  - Installed all dependencies in both `backend/` and `frontend/`.
  - Verified: backend `build` ✓, `lint:check` ✓, `test` (1/1) ✓; frontend `build` ✓, `lint` ✓.
- [x] **Phase 3 — Schemas & Auth** (2026-12-24)
  - Created all 14 Mongoose schemas: `User`, `Building`, `Room`, `Equipment`, `Category`, `Counter`, `Ticket` (with indexes + text index), `TicketHistory`, `Comment`, `Intervention`, `Rating` (unique `ticketId`), `Attachment`, `Notification`, `AuditLog`.
  - Created global decorators/guards: `@Public()`, `@Roles()`, `@CurrentUser()`, `JwtAuthGuard`, `RolesGuard`.
  - Implemented `AuditModule` (immutable audit logs), `UsersModule` (profile, paginated list, admin CRUD, role/active toggles with self-protection & audit logging), `AuthModule` (register always `USER`, login, rotated `HttpOnly` refresh cookie, logout, strict rate limits, DB-backed `JwtStrategy`).
  - Wired global guards (`ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`) into `AppModule`.
  - Added unit tests for `RolesGuard`, `AuthService`, and `UsersService`.
  - Verified: backend `build` ✓, `lint:check` ✓, `test` (4/4 suites, 14/14 tests) ✓.
- [x] **Phase 4 — Business Logic & Tests** (2026-12-24)
  - Implemented reference data CRUD modules (`buildings`, `rooms`, `equipment` + QR code PNG endpoint + at-risk 90-day aggregation, `categories`) with 409 conflict checks on delete, soft-archiving (`isActive=false`), and audit logs.
  - Implemented pure domain rules in `tickets/utils/ticket-rules.ts` (priority formula + explainable breakdown, SLA deadlines, complete state machine validation).
  - Implemented `tickets` module (atomic `FIX-YYYY-NNNN` counter, duplicate detection & master priority/SLA recalculation, `open-match` endpoint for "Moi aussi", technician suggestion by specialty & workload, MongoDB transactions for status transitions + immutable `TicketHistory`, ownership guards).
  - Implemented `comments`, `interventions` (validates `endedAt > startedAt` & assigned tech), and `ratings` (author only, `RESOLVED`/`CLOSED`, once only).
  - Wired all modules in `AppModule`.
  - Verified: backend `build` ✓, `lint:check` ✓, `test` (7/7 suites, 33/33 tests) ✓.
- [x] **Phase 5 — Frontend Base & Auth** (2026-12-24)
  - Created shared TypeScript types (`src/types`), French labels/formatters (`src/utils/labels.ts`), Zod auth schemas (`src/schemas/auth.schema.ts`).
  - Implemented Axios API client (`src/services/api.ts`) with `withCredentials`, bearer token attachment, and automatic 401 refresh-token retry queue.
  - Created `ThemeContext` (dark mode persisted in `localStorage`) and `AuthContext` (silent refresh on mount, login, register, logout).
  - Built UI primitives (`Button`, `Input`, `Card`, `Badge`) and shared components (`StatusBadge`, `PriorityBadge`, `RoleBadge`, `StatCard`, `PageHeader`, `LoadingScreen`).
  - Built `PublicLayout`, responsive `AppLayout` (role-based sidebar + topbar), and `ProtectedRoute` with role redirection.
  - Built French public & auth pages: `LandingPage`, `AboutPage`, `FeaturesPage`, `LoginPage`, `RegisterPage`, `NotFoundPage`.
  - Verified: frontend `build` ✓, `lint` ✓.
- [x] **Phase 6 — Role Interfaces** (2026-12-24)
  - Created `tickets.service.ts` and `referential.service.ts` connected to all real REST endpoints.
  - Built `CreateTicketPage` (cascading Building → Room → Equipment, QR query prefill, live **"Moi aussi"** open-match detection).
  - Built `TicketsListPage` (search, status/priority filters, SLA countdown, pagination, overdue view).
  - Built `TicketDetailPage` (explainable **"Pourquoi CRITIQUE ?"** priority breakdown, immutable history timeline, comments, technician interventions, manager assignment suggestion, reject/close/reopen actions, author rating).
  - Built `RoleDashboardPage` (real stats + recent tickets per role), `ProfilePage`, and full ADMIN CRUD pages (`AdminUsersPage`, `AdminBuildingsPage`, `AdminEquipmentPage` with QR code modal/print, `AdminCategoriesPage`).
  - Wired all routes in `src/App.tsx`.
  - Verified: frontend `build` ✓, `lint` ✓.
- [x] **Phase 7 — Notifications, Files, Stats & Extras** (2026-12-24)
  - Backend: Implemented `notifications` (Mongo persistence + authenticated Socket.IO gateway joining `user:<id>` room), `files` (Multer upload with magic-byte validation for JPEG/PNG/WebP, max 5 files / 5 MB, UUID filenames, authorized streaming), `stats` (overview, by-building, SLA, technicians aggregations), and `scheduler` (`@Cron('*/15 * * * *')` SLA escalation + dev-only demo overdue trigger).
  - Frontend: Upgraded typography & SaaS styling (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`). Built `NotificationsPage`, `StatsPage` (Recharts Bar/Pie/Workload charts + CSV export), `KanbanPage`, and `CampusViewPage` (health-colored building cards).
  - Note: Could not inspect `Transport_Pfe` outside the workspace sandbox; please share its font name/CSS if you'd like an exact match.
  - Verified: backend `build` ✓, `test` (7/7 suites, 33/33 tests) ✓; frontend `build` ✓, `lint` ✓.
- [x] **Phase 8 — Seed Script, Polish & Complete Docs** (2026-12-24)
  - Created idempotent `backend/src/database/seed.ts` (`npm run seed`) with 1 admin, 2 managers, 4 technicians (IT, ELECTRICAL, PLUMBING, HVAC), 10 users, 3 buildings, 9 rooms, 6 equipment, 6 categories, tickets across every status/priority (including duplicate & overdue), history, comments, interventions, ratings, notifications, and aligned counter.
  - Created `README.md`, `docs/API.md`, `docs/INSTALLATION.md`, `docs/USER_GUIDE.md`, and `docs/DEMO.md`.
  - Final checks: backend `build` ✓, `lint:check` ✓, `test` (7/7 suites, 33/33 tests) ✓; frontend `build` ✓, `lint` ✓.
  - Note: E2E tests and live browser checks require a running MongoDB replica set (`rs0` via Docker or MongoDB Atlas URI in `backend/.env`).

## Notes & Key Decisions
- Ignoring PostgreSQL from the dossier; strictly MongoDB + Mongoose (`rs0` replica set for transactions).
- All user-facing UI text in French; code/API/docs in English.
- Global API prefix `/api`; Swagger docs at `/api/docs`.
- Strict phase gate: stop after each phase summary and wait for `"continue"`.
