# BRO TECH — DARK NEON ELITE

Flagship futuristic hardware e-commerce platform built for **BRO TECH (Jaleswar, Odisha)** using React, Vite, TypeScript, Tailwind CSS, Motion, Lucide React, React Router, Hono on Cloudflare Pages Functions, Drizzle ORM, and Neon Serverless PostgreSQL.

## Storefront Heritage
- **Brand:** BRO TECH (`ବ୍ରୋ ଟେକ୍`) — *Technology. Innovation. Discovery.* / *Tech for Better Tomorrow*
- **Address:** Station Bazar, Jaleswar, Near Bharat Petroleum, Balasore, Odisha - 756032
- **Contact:** M. `8847806091`, `6372333303`
- **Trade Coverage:** Retail & Wholesale · All Over Odisha & Pan-India Delivery Available

---

## Architecture Overview
- **Frontend (`src/`):** Code-split React 19 SPA with Dark Neon Elite design tokens, Motion animations, interactive 3D-tilt product inspection, cart drawer, hardware spec comparator, order tracker, customer portal, and full admin BI console.
- **API Edge Layer (`functions/api/[[route]].ts`):** Hono router executing inside Cloudflare Pages Functions (`_routes.json` restricts invocations strictly to `/api/*` so static assets serve directly from Cloudflare Edge CDN).
- **Database (`shared/db/schema.ts`, `drizzle/`):** 21 relational PostgreSQL tables via Drizzle ORM + `@neondatabase/serverless` HTTP driver.
- **Security:** PBKDF2-SHA256 (`100,000` iterations, Web Crypto native within Cloudflare Workers limits), opaque SHA-256 hashed `HttpOnly` session cookies, same-origin CSRF enforcement, Zod validation & sanitization, sliding-window rate limiting, and server-side RBAC for `/api/admin/*`.
- **Checkout & Deferred Payment Architecture:** `functions/lib/payments.ts` uses `DeferredCheckoutAdapter` (`paymentMode: "deferred_offline"`, `paymentStatus: "pending_integration"`). Zero card, UPI, or banking credentials are collected; future payment gateways plug directly into `PaymentProviderAdapter`.

---

## Neon PostgreSQL Setup & Drizzle Migrations

1. Create a Neon PostgreSQL database at [neon.tech](https://neon.tech) and copy your pooled connection string.
2. Export `DATABASE_URL` and `SESSION_SECRET` (or place them in `.dev.vars` for local Wrangler testing — never commit secrets):
   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@ep-your-project.region.aws.neon.tech/neondb?sslmode=require"
   SESSION_SECRET="your-64-char-random-secret"
   ```
3. Push/apply Drizzle schema migrations and seed the catalog:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
   > **Seeded Demo Accounts:**
   > - **Admin:** `admin@brotech.in` / `BroTechAdmin!2026` (override via `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`)
   > - **Customer:** `customer@brotech.in` / `BroTechUser!2026`
   > Change demo passwords immediately before exposing a public production site.

---

## Local Development & Verification

### Option A: Local Full-Stack with Neon Cloud DB
1. Create `.dev.vars` from `.env.example` with your Neon `DATABASE_URL` and `SESSION_SECRET`.
2. Run migrations + seed: `npm run db:migrate && npm run db:seed`.
3. Build and run Cloudflare Pages locally:
   ```bash
   npm run pages:dev
   ```

### Option B: Local Zero-Cloud Postgres Bridge (PGlite)
For offline / local verification without a cloud Neon connection:
```bash
# Terminal 1: Start local Postgres HTTP SQL bridge on 127.0.0.1:5433
npm run dev:local-db

# Terminal 2: With .dev.vars pointing NEON_LOCAL_HTTP_ENDPOINT="http://127.0.0.1:5433/sql"
npm run pages:dev
```

### Automated Tests & Typecheck
```bash
npm run typecheck
npm test
npm run build
```

---

## Cloudflare Pages & GitHub Production Deployment

1. Push this repository to GitHub:
   ```bash
   git add .
   git commit -m "feat: bro-tech dark neon elite platform"
   git remote add origin https://github.com/<your-org>/<your-repo>.git
   git push -u origin main
   ```
2. In **Cloudflare Dashboard -> Workers & Pages -> Create -> Pages -> Connect to Git**:
   - **Framework preset:** Vite
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Add **Environment Variables** (both **Production** and **Preview** environments):
   - `DATABASE_URL` (Encrypted Secret — Neon PostgreSQL connection string)
   - `SESSION_SECRET` (Encrypted Secret — 64-char random string)
   - `PUBLIC_SITE_URL` (e.g., `https://bro-tech-dark-neon-elite.pages.dev`)
4. Or deploy directly via Wrangler CLI:
   ```bash
   npx wrangler pages project create bro-tech-dark-neon-elite --production-branch main
   npx wrangler pages secret put DATABASE_URL --project-name bro-tech-dark-neon-elite
   npx wrangler pages secret put SESSION_SECRET --project-name bro-tech-dark-neon-elite
   npm run pages:deploy
   ```
   Every pull request branch connected via GitHub automatically provisions an isolated Cloudflare Pages **Preview Deployment**.
