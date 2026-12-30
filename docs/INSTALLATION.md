# FixIt Campus — Installation Guide

## Prerequisites
- **Node.js** 20+ (tested on v26)
- **npm** 10+
- **MongoDB Replica Set** (via Docker Compose or MongoDB Atlas)

## Option A — Local MongoDB with Docker Compose
```bash
docker compose up -d
docker compose ps
```
The container automatically initializes replica set `rs0`.

## Option B — MongoDB Atlas
1. Create a free M0 cluster on MongoDB Atlas.
2. Copy the connection string into `backend/.env`:
   ```env
   MONGODB_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/fixit-campus?retryWrites=true&w=majority
   ```

## Backend
```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run start:dev
```
Verify:
- Health: `http://localhost:3000/api/health`
- Swagger: `http://localhost:3000/api/docs`

## Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173`.
