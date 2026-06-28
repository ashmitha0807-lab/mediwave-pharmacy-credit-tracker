# Mediwave Credit & Dues Collection API

Backend for the Pharmacy Credit & Dues Collection Tracker (Phase 0–3 of the platform plan).
Implements: auth + RBAC, pharmacies/invoices/payments, the risk-scoring engine, audit logging,
in-app notifications, and the cron jobs that drive automatic overdue tracking.

## Setup in GitHub Codespaces

1. **Drop this folder into your repo** (e.g. as `apps/api/` alongside your existing frontend), or as its own repo.

2. **Add a PostgreSQL instance.** Easiest options inside Codespaces:
   - Use a free hosted Postgres (Neon, Supabase, Railway) and paste the connection string — zero setup, works immediately in Codespaces. **Recommended for now.**
   - Or run Postgres in a devcontainer service if you want it fully local — let me know if you want that `.devcontainer/docker-compose.yml` added.

3. **Install dependencies:**
   ```bash
   cd apps/api   # or wherever you placed this folder
   npm install
   ```

4. **Configure environment:**
   ```bash
   cp .env.example .env
   ```
   Then edit `.env`:
   - `DATABASE_URL` → your Postgres connection string
   - `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` → any long random strings (e.g. run `openssl rand -hex 32` twice)
   - `CLIENT_ORIGIN` → your Vite dev server URL (default `http://localhost:5173`, or your Codespaces forwarded URL)

5. **Create the database schema:**
   ```bash
   npm run prisma:migrate
   ```
   This will prompt you to name the migration (e.g. `init`) and creates every table from `prisma/schema.prisma`.

6. **Seed demo data (Super Admin login + sample pharmacy):**
   ```bash
   npm run seed
   ```
   Login: `admin@mediwave.example` / `ChangeMe123!` — **change this password as soon as you log in.**

7. **Run the API:**
   ```bash
   npm run dev
   ```
   API will be live at `http://localhost:4000` (or your Codespaces forwarded port). Health check: `GET /health`.

## Wiring up your existing frontend

Your frontend just needs to:
1. Call `POST /api/auth/login` with `{ email, password }` → store the returned `accessToken` in memory/state (not localStorage, for security) and attach it as `Authorization: Bearer <token>` on every API call.
2. The refresh token is set as an httpOnly cookie automatically — call `POST /api/auth/refresh` when a request gets a 401 to get a new access token transparently.
3. Replace any local/mock pharmacy, invoice, and payment state with calls to `/api/pharmacies`, `/api/invoices`, `/api/payments`.
4. Hit `/api/analytics/dashboard` for all the smart-dashboard numbers (total outstanding, today's collections, top 10 high-risk, insights strings) in one call.

## What's implemented vs. still to come

**Done in this scaffold (Phases 0–3 + dashboard data):**
- JWT auth with refresh tokens, bcrypt password hashing
- Role-based access control middleware (Super Admin / Management / Collection Staff / Pharmacy Customer)
- Pharmacies, Invoices, Payments CRUD with proper validation (Zod)
- Risk-scoring engine matching your exact formula and bands (🟢🟡🟠🔴)
- Audit log on every mutating action
- Dashboard analytics endpoint (outstanding, today's collections, top 10 risk, AI-style insight strings, monthly trend, credit utilization)
- In-app notifications table + endpoints
- Nightly cron: mark broken promises, recompute every pharmacy's risk score
- Daily cron: build a collection summary for Admin/Management
- Notification provider interface ready for WhatsApp (Phase 6 — currently logs instead of sending)

**Not yet built (next phases — say the word and I'll build these next):**
- PDF/Excel report generation engine with dynamic filters (Phase 5)
- Escalation workflow endpoints + follow-up scheduling UI hooks (Phase 3 backend models exist, routes not yet exposed)
- Real email/WhatsApp sending (currently stubbed/logged)
- Pharmacy customer self-service portal endpoints
- Frontend integration itself — this is API-only; your React app needs to call these endpoints

## Security notes before going to production
- Change every secret in `.env` — never commit `.env` itself (already gitignored below).
- Put this behind HTTPS in production (Railway/Render handle this for you).
- Review the rate limiter settings in `src/app.ts` for your real traffic patterns.
