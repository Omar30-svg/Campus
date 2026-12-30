# FixIt Campus — API Reference

Global prefix: `/api`  
Interactive Swagger UI: **`/api/docs`**

## Auth
- `POST /api/auth/register` *(public)* — creates `USER`, returns `{ accessToken, user }`, sets `HttpOnly` refresh cookie
- `POST /api/auth/login` *(public)* — authenticates & sets refresh cookie
- `POST /api/auth/refresh` *(public)* — rotates refresh cookie & returns new `accessToken`
- `POST /api/auth/logout` — revokes refresh hash & clears cookie

## Users
- `GET /api/users/me`, `PATCH /api/users/me`
- `GET /api/users`, `GET /api/users/:id` *(MANAGER, ADMIN)*
- `POST /api/users`, `DELETE /api/users/:id` *(ADMIN)*
- `PATCH /api/users/:id/role`, `PATCH /api/users/:id/active` *(ADMIN)*

## Reference Data
- `CRUD /api/buildings` *(write: ADMIN)*
- `CRUD /api/rooms` *(write: ADMIN)*
- `CRUD /api/equipment` *(write: ADMIN)* + `GET /api/equipment/:id/qr`, `GET /api/equipment/at-risk`
- `CRUD /api/categories` *(write: ADMIN)*

## Tickets & Collaboration
- `POST /api/tickets` *(USER, MANAGER, ADMIN)* — auto priority, SLA, duplicate detection
- `GET /api/tickets/open-match` — "Moi aussi" helper
- `GET /api/tickets` — search, filters (`status`, `priority`, `buildingId`, `overdue`), sort, pagination
- `GET /api/tickets/:id` — details + `priorityBreakdown`
- `PATCH /api/tickets/:id`, `DELETE /api/tickets/:id` *(ADMIN)*
- `GET /api/tickets/:id/suggest-technician` *(MANAGER, ADMIN)*
- `PATCH /api/tickets/:id/assign` *(MANAGER)*
- `PATCH /api/tickets/:id/status` *(TECHNICIAN, MANAGER)*
- `PATCH /api/tickets/:id/reject` *(MANAGER)*
- `PATCH /api/tickets/:id/close` *(MANAGER, author)*
- `PATCH /api/tickets/:id/reopen` *(MANAGER, author)*
- `GET /api/tickets/:id/history`
- `POST /api/tickets/:id/comments`, `GET /api/tickets/:id/comments`, `DELETE /api/comments/:id` *(ADMIN)*
- `POST /api/tickets/:id/interventions`, `GET /api/tickets/:id/interventions`, `PATCH /api/interventions/:id`
- `POST /api/tickets/:id/rating`, `GET /api/ratings` *(MANAGER, ADMIN)*

## Files, Notifications, Stats & Scheduler
- `POST /api/tickets/:id/attachments`, `GET /api/tickets/:id/attachments`, `GET /api/files/:attachmentId`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- `GET /api/stats/overview`, `by-building`, `sla`, `technicians` *(MANAGER, ADMIN)*
- `POST /api/scheduler/demo-overdue/:ticketId` *(ADMIN, dev-only)*
- `GET /api/health` *(public)*
