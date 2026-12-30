# FixIt Campus

Full-stack web application for reporting, prioritizing, assigning, and tracking university campus maintenance incidents.

## Stack
- **Backend:** NestJS 10, TypeScript, Mongoose (MongoDB), JWT + Passport (`HttpOnly` rotating refresh cookie), bcrypt, Swagger (`/api/docs`), Socket.IO, `@nestjs/schedule`, Helmet, Throttler, Multer, Jest.
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS (navy + teal theme, dark mode), React Router, TanStack Query, React Hook Form, Zod, Recharts, Lucide, Sonner.
- **Database:** MongoDB 7 single-node replica set `rs0` (Docker Compose) or MongoDB Atlas.

## Quick Start

### 1. Start MongoDB (replica set `rs0`)
```bash
docker compose up -d
```
*(Or set a MongoDB Atlas connection string in `backend/.env`.)*

### 2. Backend Setup
```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run start:dev
```
- API base URL: `http://localhost:3000/api`
- Swagger docs: `http://localhost:3000/api/docs`

### 3. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
- App URL: `http://localhost:5173`

## Demo Accounts (Development Only)
Password for all seeded accounts: **`Password123!`**

| Role | Email | Specialty |
|---|---|---|
| ADMIN | `admin@fixit.campus` | — |
| MANAGER | `manager1@fixit.campus` | — |
| MANAGER | `manager2@fixit.campus` | — |
| TECHNICIAN | `tech.it@fixit.campus` | `IT` |
| TECHNICIAN | `tech.elec@fixit.campus` | `ELECTRICAL` |
| TECHNICIAN | `tech.plumb@fixit.campus` | `PLUMBING` |
| TECHNICIAN | `tech.hvac@fixit.campus` | `HVAC` |
| USER | `user1@fixit.campus` .. `user10@fixit.campus` | — |

## Testing & Quality
```bash
# Backend
cd backend
npm run build
npm run lint:check
npm test

# Frontend
cd frontend
npm run build
npm run lint
```

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Database Design](docs/DATABASE.md)
- [API Reference](docs/API.md)
- [Installation Guide](docs/INSTALLATION.md)
- [User Guide](docs/USER_GUIDE.md)
- [Demo Script (6–8 min)](docs/DEMO.md)
- [Progress Log](docs/PROGRESS.md)
