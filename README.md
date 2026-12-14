# DraftArena — Real-Time MLBB Draft Pick Simulator & Counter Analyzer

A full-stack TypeScript monorepo for simulating **Mobile Legends: Bang Bang (MLBB)** 5v5 draft picks in real time, featuring server-authoritative turn timers, two-captain WebSocket rooms, spectator mode, and a deterministic counter & team-composition analyzer.

## Architecture

```mermaid
flowchart LR
  Web["Next.js 15 App (apps/web)"] <-->|Socket.IO + REST| Server["Express + Socket.IO Server (apps/server)"]
  Web -->|Imports pure domain logic| Shared["@draft-arena/shared (Engine + Analyzer)"]
  Server -->|Imports schemas, state machine, analyzer| Shared
  Server -->|Prisma ORM (or InMemory Repo)| DB[(PostgreSQL 16)]
```

## Key Features

- **Authentic Draft Formats**:
  - **Tournament 10-Ban (MPL)**: 20-step sequence (Ban Phase 1 → Pick Phase 1 → Ban Phase 2 → Pick Phase 2).
  - **Ranked 6-Ban**: 16-step sequence (Ban Phase → Pick Phase).
- **Real-Time Multiplayer, Smart Bot & Solo Sandbox**:
  - **vs Smart Bot**: Play Blue or Red against `DraftBot Pro` / `DraftBot Normal` that automatically bans `S+` threats and counter-picks your lineup in real time.
  - **Solo Sandbox**: Test drafts single-handedly with 1-click start.
  - **2-Captain Live (`versus`)**: Cryptographic captain tokens (`blueToken`, `redToken`) + shareable spectator links with live hover previews and synchronized countdowns.
- **Server-Authoritative State Machine & Timers**:
  - Rejects out-of-turn or duplicate picks; auto-skips expired ban turns and auto-locks hovered/top-recommended heroes on expired pick turns.
- **Live Counter & Composition Analyzer**:
  - Full catalog of 133 MLBB heroes synced with live **Mythical Glory (7d)** win rate, pick rate, ban rate, and `S+`–`C` tier list.
  - **2-Layer Auto-Update**:
    - **Runtime Background Sync (`MetaSyncService`)**: Server automatically refreshes patch version, hero stats, and new heroes every 6 hours (`AUTO_SYNC_META=true`, `META_SYNC_INTERVAL_MS=21600000`) and persists updates to PostgreSQL without rebuilding. Trigger anytime via `POST /api/meta/sync` or the **Sync Live Meta** button in `/heroes`.
    - **Scheduled GitHub Actions Cron (`.github/workflows/sync-meta.yml`)**: Runs every Monday & Thursday (`0 3 * * 1,4` UTC) or manually via `workflow_dispatch`, verifies tests, and commits updated `heroesData.json` snapshots.
  - Phase-aware recommendations: prioritizes high ban-rate `S+` threats and ally counters during Ban Phase, and counter-picks, synergy, lane balance, and current-patch meta strength during Pick Phase.
  - Evaluates physical/magic damage split, durability/CC/mobility/burst averages, optimal lane coverage, key counter matchups, **recommended counter items** (Dominance Ice, Athena's Shield, Blade Armor, Winter Crown, etc.), and **1-click PNG Draft Card export**.
- **Production-Ready Engineering**:
  - Strict TypeScript across npm workspaces, Zod validation, Vitest unit & integration tests (REST + Socket.IO), multi-stage Dockerfiles, `docker-compose.yml`, and GitHub Actions CI.

## Quickstart (Zero-Docker Local Memory Mode)

```bash
npm install
npm run build:shared
npm run prisma:generate -w @draft-arena/server
npm run dev
```

- Web UI: `http://localhost:3000`
- API & WebSocket Server: `http://localhost:4000`

## Full Stack with PostgreSQL & Docker

```bash
docker compose up --build
```

Starts PostgreSQL 16, pushes the Prisma schema, seeds the 133-hero catalog, and boots both `@draft-arena/server` and `@draft-arena/web`.

## API & WebSocket Contracts

| Endpoint / Event | Purpose |
| --- | --- |
| `GET /health` | Server health, active storage mode (`memory` / `prisma`), DB status |
| `GET /api/heroes?q=&lane=&role=&tier=&sortBy=` | Filter & sort 133-hero catalog + patch meta snapshot |
| `GET /api/meta/status` | View background meta auto-sync status and patch info |
| `POST /api/meta/sync` | Trigger immediate live meta sync from upstream API |
| `POST /api/rooms` | Create draft room and issue Blue/Red/Solo tokens |
| `GET /api/rooms/:code` | Fetch room snapshot + live `DraftAnalysisReport` |
| `GET /api/drafts` | List recent completed drafts |
| `POST /api/analyze` | Stateless draft lineup evaluation |
| `room:join` / `room:ready` | Join with token (or as spectator) and ready up |
| `room:hover` / `room:lock` | Broadcast live hover and lock hero for active turn |
| `room:rematch` | Reset room for another draft |

## Free Production Deployment (Neon + Render + Vercel)

1. **Database (Neon Postgres)**: Create a free PostgreSQL database at [neon.tech](https://neon.tech) and copy the `DATABASE_URL` connection string.
2. **Backend (Render)**: Connect this repo on Render using [render.yaml](render.yaml), set `DATABASE_URL` and `CORS_ORIGIN` (your Vercel URL), and deploy.
3. **Frontend (Vercel)**: Import this repo on Vercel with Root Directory set to `apps/web` (uses `apps/web/vercel.json`), set `NEXT_PUBLIC_API_URL` to your Render backend URL, and deploy.

## Testing & Verification

```bash
npm run build:shared
npm run prisma:generate -w @draft-arena/server
npm run typecheck
npm test
npm run build
npm run test:e2e
```
