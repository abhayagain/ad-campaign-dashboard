# AdMetrics — Ad Campaign Management & Analytics Dashboard

A full-stack software engineering project for creating, managing, and analyzing multi-channel advertising campaigns. Designed as a production-structured SaaS analytics workspace with strict TypeScript contracts, dual database adapters (`node:sqlite` out of the box and PostgreSQL 18 via Prisma 6), sum-based KPI analytics, and code-split React visualizations.

## Objectives

- Provide a unified workflow for managing advertising campaigns across **Google Ads**, **Meta Ads**, **LinkedIn Ads**, and **YouTube Ads**.
- Persist campaign definitions and unique daily UTC performance records durably with referential integrity.
- Compute accurate funnel and efficiency metrics (`CTR`, `CPC`, `CPA`, `CVR`, `ROAS`) strictly from aggregated sums rather than averaging daily rates.
- Support both zero-configuration local execution (`node:sqlite`) and relational PostgreSQL (`Prisma 6`) deployments without code changes.

## Implemented Features

- **Campaign Overview (`Overview`):**
  - Five KPI summary cards (`Total Spend`, `Impressions`, `Clicks`, `Conversions`, `ROAS`) backed by `GET /api/analytics`.
  - Actionable **Campaign Insights** highlighting lifetime budget thresholds (`>= 80%` warning and `>= 100%` critical/overspent) for `Active` and `Paused` campaigns, plus campaigns incurring spend with zero conversions in the filtered date range.
  - Lazy-loaded Recharts daily spend & conversions area chart and consistently filtered period summary table.
- **Campaign Management (`Campaigns`):**
  - Full lifecycle CRUD (`Create`, `Edit`, `Pause`/`Resume`, `Archive`/`Restore` via `Archived` status, and `Delete` with confirmation modal).
  - Real-time name search, platform filter, status pill tabs with counts, and row-level loading/disabled states.
  - Accessible **Daily Performance Metrics** dialog (`GET`/`PUT /api/campaigns/:id/performance/:date`) that prefills existing values for the chosen UTC calendar date, validates integer metrics (`0..2,147,483,647`) and USD amounts (`$0..$1,000,000,000`, max 2 decimals), previews calculated rates live, and recomputes campaign lifetime totals.
- **Campaign Analytics (`Analytics`):**
  - Shared UTC date presets (`Last 7 Days`, `Last 14 Days`, `Last 30 Days`, `All Time`), custom `From`/`To` date inputs, platform, status, and debounced name search filters with `Reset Filters` and stale-request cancellation (`AbortController`).
  - Interactive daily trend chart with mode switching (`Spend vs. Revenue`, `Spend vs. Conversions`, `Clicks vs. Conversions`).
  - **Side-by-Side Campaign Comparison** for any two filtered campaigns, `Budget vs. Spend` horizontal bar chart, **Platform** and **Status** breakdowns, and per-campaign metrics table.
  - Spreadsheet-safe **CSV Export** with formula-injection prefix neutralization (`=`, `+`, `-`, `@`, tab, and carriage return prefixed with `'`).
- **Workspace Settings (`Settings`):**
  - Persists Account Display Name and Default Reporting Period in browser `localStorage` and applies them across Overview, Campaigns, and Analytics.
  - Displays live `/api/health` connection status and active storage driver (`Local SQLite (node:sqlite)` or `PostgreSQL (Prisma 6)`).

## Screenshots

### Campaign Overview
![AdMetrics Campaign Overview](docs/screenshots/overview.png)

### Campaign Management
![AdMetrics Campaign Management](docs/screenshots/campaigns.png)

### Campaign Analytics & Comparison
![AdMetrics Campaign Analytics](docs/screenshots/analytics.png)

### Workspace Settings & Storage Health
![AdMetrics Workspace Settings](docs/screenshots/settings.png)

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8 (Rolldown code-splitting), Recharts 3, Lucide React |
| **Frontend Tooling** | `oxlint`, `tsc -b` |
| **Backend** | Node.js 24 (ESM), Express 5, TypeScript, `dotenv`, `cors` |
| **Default Storage** | Built-in `node:sqlite` (`DatabaseSync`, WAL mode, foreign keys enforced) |
| **PostgreSQL Adapter** | PostgreSQL 18 + Prisma 6 (`@prisma/client`, `pg`, optional `@embedded-postgres/windows-x64` for Windows x64 local setup) |
| **Testing** | Node built-in `node:test` & `node:assert/strict` via `tsx` |

## Architecture

```mermaid
flowchart LR
    UI["React 19 SPA (Vite + Lazy Routes)"] -->|"HTTP /api/*"| Proxy["Vite Dev Proxy (:5173 -> :3001)"]
    Proxy --> API["Express 5 REST API (TypeScript ESM)"]
    API --> Val["Input Validation & Rate Engine"]
    API --> Store["CampaignStore Interface"]
    Store -->|"Default Local Mode"| SQLite["node:sqlite (admetrics.db)"]
    Store -->|"DATABASE_URL or Local PG18"| Prisma["Prisma 6 Client (pg driver)"]
    Prisma --> PG["PostgreSQL 18 Server"]
```

- **Storage Abstraction (`CampaignStore`):** Express routes in `backend/src/app.ts` interact solely with the `CampaignStore` interface (`SqliteCampaignStore` or `PrismaCampaignStore`), selected at startup by `initializeStoreFromEnv()`.
- **Frontend Code Splitting:** Heavy visualization and secondary views (`PerformanceChart`, `CampaignManagementPage`, `AnalyticsPage`, `SettingsPage`) are loaded lazily via `React.lazy`, with `react`, `recharts`, and `lucide-react` split into dedicated cacheable vendor chunks.

## Database Schema & Relationships

Defined in `backend/prisma/schema.prisma` (and mirrored for SQLite in `backend/src/db/sqliteStore.ts`):

```mermaid
erDiagram
    campaigns ||--o{ daily_performance : "has daily metrics (cascade delete)"
    campaigns {
        string id PK
        string name
        string platform
        string objective
        string status
        float budget
        datetime created_at
        datetime updated_at
    }
    daily_performance {
        string id PK
        string campaign_id FK
        string date "YYYY-MM-DD (UTC)"
        int impressions
        int clicks
        int conversions
        float spend
        float revenue
        datetime created_at
        datetime updated_at
    }
    app_metadata {
        string key PK
        string value
        datetime updated_at
    }
```

- **Key Constraints & Indexes:**
  - `daily_performance` enforces `UNIQUE (campaign_id, date)` so repeated writes for the same campaign and UTC date perform atomic upserts instead of creating duplicates.
  - `daily_performance` indexes `(date)` for fast range queries, and defines `ON DELETE CASCADE` on `campaign_id` so deleting a campaign removes all of its daily records cleanly.
  - `app_metadata` stores `demo_seed_v1` to guarantee one-time demo seeding on fresh databases without ever overwriting real records or reseeding an intentionally emptied database.

## REST API Reference

Base URL in development: `http://localhost:3001` (or `/api/*` via Vite dev proxy on `http://localhost:5173`).

| Method & Path | Description | Status Codes |
| --- | --- | --- |
| `GET /api/health` | Verifies API and active database connectivity (`SELECT 1`) | `200`, `503` |
| `GET /api/campaigns` | Lists campaigns with derived lifetime totals (`?platform=&status=&search=`) | `200`, `400` |
| `GET /api/campaigns/:id` | Fetches a single campaign with lifetime totals | `200`, `404` |
| `POST /api/campaigns` | Creates a campaign (`spend`, `clicks`, `conversions`, `roas` start at `0`) | `201`, `400` |
| `PUT /api/campaigns/:id` | Updates editable fields while preserving performance history | `200`, `400`, `404` |
| `PATCH /api/campaigns/:id/status` | Updates status (`Active`, `Paused`, `Completed`, `Archived`) | `200`, `400`, `404` |
| `DELETE /api/campaigns/:id` | Deletes a campaign and cascades to its daily metrics | `204`, `404` |
| `GET /api/campaigns/:id/performance` | Lists daily records for a campaign (`?from=&to=`) | `200`, `400`, `404` |
| `GET /api/campaigns/:id/performance/:date` | Fetches one UTC date record (`CAMPAIGN_NOT_FOUND` or `PERFORMANCE_NOT_FOUND`) | `200`, `400`, `404` |
| `PUT /api/campaigns/:id/performance/:date` | Creates or updates daily metrics for a valid UTC date (`YYYY-MM-DD`) | `200`, `400`, `404` |
| `GET /api/analytics` | Returns aggregated `totals`, `dailySeries`, `perCampaign`, `platformBreakdown`, `statusBreakdown` (`?from=&to=&platform=&status=&search=`) | `200`, `400` |

Invalid JSON returns `400`, payloads over `100kb` return `413`, and unexpected server errors return a sanitized `500` without leaking internal database details.

## Analytics Formulas

All KPI rates are computed from aggregated sums over the filtered scope (never averaged from daily or row-level ratios), returning `0` when the denominator is `0`:

| Metric | Formula |
| --- | --- |
| **CTR (%)** | `(sum(clicks) / sum(impressions)) * 100` |
| **CPC ($)** | `sum(spend) / sum(clicks)` |
| **CPA ($)** | `sum(spend) / sum(conversions)` |
| **CVR (%)** | `(sum(conversions) / sum(clicks)) * 100` |
| **ROAS (x)** | `sum(revenue) / sum(spend)` |
| **Lifetime Campaign Metrics** | Derived directly from all `daily_performance` rows belonging to that campaign |

## Installation & Setup

### Prerequisites
- **Node.js 24+** and **npm**

### Option A: Zero-Config Local Setup (`node:sqlite`, All Operating Systems)

When `DATABASE_URL` is unset and local PostgreSQL opt-in is absent, the backend uses Node 24's built-in `node:sqlite` database at `backend/data/admetrics.db` (gitignored) and seeds 6 demo campaigns with 69 daily UTC performance records spanning up to 14 days once on an empty database.

```bash
# 1. Start the backend API (http://localhost:3001)
cd backend
npm ci
npm run dev

# 2. In a second terminal, start the frontend dev server (http://localhost:5173)
cd frontend
npm ci
npm run dev
```

### Option B: Managed Local PostgreSQL 18 + Prisma 6 (Windows x64)

From the repository root on Windows x64 (`Node.js 24+`), a single command provisions an isolated local PostgreSQL 18 cluster outside the repository and OneDrive:

```powershell
# Run with the backend stopped so Prisma client binaries can be generated cleanly
npm.cmd --prefix backend run setup:postgres
```

What `setup:postgres` performs:
1. Checks for conflicting `DATABASE_URL` settings, unowned directories under `%LOCALAPPDATA%\AdMetrics\pg18\cluster`, or processes bound to `127.0.0.1:55432`.
2. Ensures exact Prisma/PostgreSQL packages (`@prisma/client@6.19.0`, `pg@8.16.3`, `prisma@6.19.0`, optional `@embedded-postgres/windows-x64@18.4.0-beta.17`) and generates the Prisma Client.
3. Stages PostgreSQL 18 native binaries under `%LOCALAPPDATA%\AdMetrics\pg18\native` (an ASCII path so Windows ANSI PostgreSQL tools run reliably even when the repository sits under a non-ASCII folder such as `OneDrive\ドキュメント`) and initializes a `UTF8`, `--no-locale`, `scram-sha-256`-only cluster.
4. Stores random admin (`postgres`) and non-superuser application owner (`admetrics`) credentials strictly in `%LOCALAPPDATA%\AdMetrics\pg18\config.json` (never printed or committed to Git).
5. Applies Prisma migrations (`prisma migrate deploy`), transactionally copies existing SQLite data (`campaigns`, `daily_performance`, `app_metadata`) with UTC timestamp preservation into the empty PostgreSQL target while keeping `backend/data/admetrics.db` intact as a backup, verifies counts and totals via Prisma, and writes the ignored non-secret marker `backend/.admetrics-postgres.local.json`.

Useful Windows PostgreSQL management commands:
```powershell
npm.cmd --prefix backend run verify:postgres   # Verify live API health and PostgreSQL counts
npm.cmd --prefix backend run stop:postgres     # Cleanly stop the local PostgreSQL 18 cluster
```

### Option C: External PostgreSQL (`DATABASE_URL`, macOS / Linux / Windows)

`@embedded-postgres/windows-x64` is declared in `optionalDependencies`, so `npm ci` succeeds cleanly on macOS and Linux as well as Windows.

1. Copy `backend/.env.example` to `backend/.env` and set your PostgreSQL connection string:
   ```env
   DATABASE_URL="postgresql://postgres:postgres@localhost:5432/admetrics?schema=public"
   ```
2. Install dependencies, generate the Prisma Client, apply migrations, and start the backend:
   ```bash
   cd backend
   npm ci
   npm run prisma:generate
   npm run prisma:migrate
   npm run dev
   ```
3. Optional one-time demo seed on a fresh empty PostgreSQL database:
   ```bash
   SEED_DEMO_DATA=true npm run dev
   ```

## Testing & Verification

### Backend
```bash
cd backend
npm run typecheck       # TypeScript static type checking
npm test                # 14 Node tests (SQLite API CRUD, analytics math, snapshot copy, UTC & Unicode path regressions)
npm run build           # Compile TypeScript to dist/
npm run verify:postgres # Smoke test live server (/api/health, /api/campaigns, /api/analytics) against PostgreSQL
```

### Frontend
```bash
cd frontend
npm run lint            # oxlint static analysis
npm run build           # TypeScript check + Vite production bundle build
```

> **Reproducibility note:** `npm test` runs in isolation using in-memory/temporary SQLite and a mocked Prisma client so every developer can run it with zero external services. When running PostgreSQL (via `setup:postgres` on Windows x64 or an external `DATABASE_URL`), start the backend and run `npm run verify:postgres` to verify live PostgreSQL connectivity and seeded/persisted data. End-to-end UI workflows can be verified manually against the running Vite app (`http://localhost:5173`).

## Current Limitations & Future Improvements

- **Single-workspace scope:** User authentication, role-based access control, and multi-tenant workspaces are not yet implemented.
- **Browser-local preferences:** Display preferences (`accountName`, `defaultReportingPeriod`) are stored in browser `localStorage` rather than a backend user-preferences table.
- **Manual daily metric entry:** Daily metrics are entered/edited through the UI or REST API rather than automated OAuth syncs with external Google, Meta, LinkedIn, or YouTube Ads APIs.
- **CI integration test scripts:** While unit/API tests (`npm test`) and PostgreSQL API smoke verification (`verify:postgres`) are reproducible via npm scripts, dedicated live-PostgreSQL CRUD integration and Playwright browser E2E suites are not yet wired into `package.json` to keep project dependencies minimal.
- **Legacy starter files retained:** Unused starter/prototype files (`backend/src/data/campaigns.ts` and `frontend/src/assets/*`) remain in the workspace to preserve existing history cleanly; production static hosting also requires configuring a reverse proxy for `/api/*`.
- **Planned next steps:** Add authentication + multi-tenant workspace isolation, server-persisted user settings, automated ad-network webhook/OAuth ingestion jobs, CI Playwright + live PostgreSQL test suites, and scheduled reporting exports.
