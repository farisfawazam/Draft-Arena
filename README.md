# DraftArena — Real-Time MLBB Draft Pick Simulator & Counter Analyzer

[![CI](https://github.com/farisfawazam/Draft-Arena/actions/workflows/ci.yml/badge.svg)](https://github.com/farisfawazam/Draft-Arena/actions/workflows/ci.yml)
[![Auto-Sync MLBB Meta](https://github.com/farisfawazam/Draft-Arena/actions/workflows/sync-meta.yml/badge.svg)](https://github.com/farisfawazam/Draft-Arena/actions/workflows/sync-meta.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-Realtime-010101?logo=socketdotio&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma-4169E1?logo=postgresql&logoColor=white)
![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?logo=playwright&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

A production-grade full-stack TypeScript monorepo for simulating **Mobile Legends: Bang Bang (MLBB)** 5v5 draft picks in real time — featuring an authentic in-game broadcast layout, AI Smart Draft Bot, live Mythical Glory patch auto-sync (all **133 heroes**), server-authoritative turn timers, counter & item build analysis, PNG draft card export, and captain authentication with a personal analytics dashboard.

---

## Visual Showcase

### 1. Live In-Game MLBB Draft Arena & Smart Counter Picks
![Live Draft Arena](docs/screenshots/02-live-draft.png)
*Authentic 3-zone MLBB broadcast header (Blue/Red ban bars + turn timer), mirrored 5v5 pick banners, live hover previews, and phase-aware counter recommendations (`Khufra` recommended vs `Fanny` + `Ling`).*

### 2. Executive Draft Verdict & Counter Item Recommendations
![Draft Verdict and Counter Items](docs/screenshots/03-draft-verdict.png)
*Post-draft breakdown with Team Grades (`S`–`C`), Win Conditions, Biggest Threats, Key Counter Matchups, Recommended Counter Items (`Dominance Ice`, `Athena's Shield`, `Blade Armor`, `Wind of Nature`, etc.), and 1-click PNG Card export.*

### 3. Lobby (`vs Smart Bot`, `Solo Sandbox`, `2-Captain Live`)
![Arena Lobby](docs/screenshots/01-lobby.png)

### 4. Live Mythical Glory Tier List & Counter Encyclopedia (133 Heroes)
![Heroes Tier List](docs/screenshots/04-heroes-meta.png)

### 5. Captain Account & Personal Analytics Dashboard
![Captain Dashboard](docs/screenshots/05-dashboard.png)

---

## Architecture

```mermaid
flowchart LR
  Web["Next.js 15 App (apps/web)"] <-->|"Socket.IO, REST & Auth"| Server["Express + Socket.IO Server (apps/server)"]
  Web -->|"Imports pure domain logic"| Shared["@draft-arena/shared (Engine + Analyzer)"]
  Server -->|"Imports schemas & engine"| Shared
  Server -->|"Prisma or InMemory Repository"| DB[("PostgreSQL 16")]
  Sync["MetaSyncService (6h Worker) + GitHub Cron"] -->|"Fetches live Glory stats"| Upstream["arena.rone.dev (Official MLBB Stats)"]
  Sync -->|"Updates live catalog & DB"| Server
```

---

## Engineering Highlights

- **Strict TypeScript Monorepo (`packages/shared`, `apps/server`, `apps/web`)**: Zero-IO pure domain package shared across frontend & backend (`strict: true`, `noUncheckedIndexedAccess: true`), eliminating contract drift.
- **Server-Authoritative Draft State Machine**: Enforces authentic **MPL Tournament 10-Ban** (20 steps) and **Ranked 6-Ban** (16 steps) turn orders, validates captain tokens, handles server-side turn timers, and automates AI Smart Bot hover & lock sequences.
- **2-Layer Live Meta Auto-Sync**:
  - **Runtime Background Worker (`MetaSyncService`)**: Automatically fetches live Mythical Glory (7d) win/pick/ban rates, patch versions, and newly released heroes every 6 hours (`POST /api/meta/sync` for manual trigger).
  - **GitHub Actions Cron Bot (`.github/workflows/sync-meta.yml`)**: Runs twice weekly (`0 3 * * 1,4` UTC), runs tests, and commits updated snapshots automatically.
- **Phase-Aware Counter, Verdict & Item Engine**: Scores `S+` ban priorities during Ban Phase; evaluates counter matchups, synergies, damage balance, optimal 5-lane assignment (`EXP`, `Jungle`, `Mid`, `Gold`, `Roam`), team grades, win conditions, and counter-item builds during Pick Phase.
- **Auth & Repository Abstraction**: Password hashing via Node `scryptSync` + `timingSafeEqual` and HMAC-SHA256 signed session tokens (`httpOnly` cookie + Bearer fallback), backed by interchangeable `InMemoryDraftRepository` and `PrismaDraftRepository`.
- **Draft Replay & Web Audio SFX**: Step-by-step replay scrubber (`DraftReplayPlayer`) on `/draft/[code]` plus synthesized ban/lock/countdown Web Audio cues (`soundEffects.ts`) with mute toggle.
- **AI Coach Match Playbook**: Generates early-game, mid/late, teamfight, and MVP strategy via Gemini API (`GEMINI_API_KEY`) with automatic local Tactical Rule Engine fallback (`buildRuleBasedPlaybook`).
- **Full Verification & CI**: 21 Vitest unit & REST/Socket.IO integration tests (`packages/shared` + `apps/server`), Playwright E2E browser tests, multi-stage Dockerfiles, and GitHub Actions CI.

---

## Fresh PC Setup (Clone to Running in 2 Minutes)

### Prerequisites
- **Node.js 20+** and **npm 10+**
- **Git**
- *(Optional)* **Docker Desktop** (only if running local PostgreSQL via `docker-compose.yml`; zero-Docker `memory` mode works out of the box)

### Step-by-Step Setup

```bash
# 1. Clone the repository
git clone https://github.com/farisfawazam/Draft-Arena.git
cd Draft-Arena

# 2. Create local environment file
cp .env.example .env    # Windows PowerShell: Copy-Item .env.example .env

# 3. Install workspace dependencies
npm install

# 4. Build shared domain package & generate Prisma client
npm run build:shared
npm run prisma:generate -w @draft-arena/server

# 5. Start API + Web dev servers (defaults to STORAGE_MODE=memory)
npm run dev
```

- **Web UI**: `http://localhost:3000`
- **API & WebSocket Server**: `http://localhost:4000`

*(Optional for E2E browser tests on a fresh machine)*:

```bash
npx playwright install chromium
```

## Full Stack with PostgreSQL & Docker

```bash
docker compose up --build
```

Starts PostgreSQL 16, pushes the Prisma schema, seeds the 133-hero catalog, and boots both `@draft-arena/server` and `@draft-arena/web`.

## Free Production Deployment (Neon + Render + Vercel)

See the full step-by-step guide in [DEPLOY.md](DEPLOY.md) (uses [render.yaml](render.yaml) and [apps/web/vercel.json](apps/web/vercel.json)).

---

## API & WebSocket Contracts

| Endpoint / Event | Purpose |
| --- | --- |
| `GET /health` | Server health, storage mode (`memory` / `prisma`), DB status, live patch version |
| `GET /api/heroes?q=&lane=&role=&tier=&sortBy=` | Filter & sort 133-hero catalog + live patch meta snapshot |
| `GET /api/meta/status` / `POST /api/meta/sync` | Inspect background auto-sync status or trigger immediate patch sync |
| `POST /api/auth/register` / `login` / `logout` / `GET /api/auth/me` | Captain account authentication (`scrypt` + HMAC session token) |
| `GET /api/dashboard` / `DELETE /api/dashboard/drafts/:code` | Personal draft analytics, favorite heroes, and saved draft management |
| `POST /api/rooms` / `GET /api/rooms/:code` | Create room (`bot` / `solo` / `versus`) and fetch live state + `DraftAnalysisReport` |
| `POST /api/rooms/:code/coach` | Generate AI Coach Playbook (Gemini API or tactical rule-engine fallback) |
| `GET /api/drafts` / `POST /api/analyze` | List recent completed drafts / stateless lineup evaluation |
| `room:join` / `room:ready` / `room:hover` / `room:lock` / `room:rematch` | Real-time Socket.IO draft synchronization & bot automation |

---

## Testing & Verification

```bash
npm run build:shared
npm run prisma:generate -w @draft-arena/server
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Verified baseline: `typecheck` clean across all 3 workspaces, **21/21** Vitest tests (`14` in `packages/shared`, `7` in `apps/server`), Next.js production build (`7` routes), and **2/2** Playwright Chromium E2E tests (`e2e/draft-arena.spec.ts`).

---

## Environment Variables Reference

Copy `.env.example` to `.env` for local overrides:

| Variable | Scope | Default | Description |
| --- | --- | --- | --- |
| `PORT` | Server | `4000` | Express + Socket.IO HTTP port |
| `CORS_ORIGIN` | Server | `http://localhost:3000` | Comma-separated allowed frontend origins |
| `STORAGE_MODE` | Server | `memory` | `memory` (zero-DB local mode) or `prisma` (PostgreSQL persistence) |
| `DATABASE_URL` | Server | `postgresql://postgres:postgres@localhost:5432/draftarena?schema=public` | PostgreSQL connection string when `STORAGE_MODE=prisma` |
| `AUTO_SYNC_META` | Server | `true` (`false` in tests) | Enable 6h background Mythical Glory patch sync |
| `META_SYNC_INTERVAL_MS` | Server | `21600000` | Auto-sync interval in ms (`21600000` = 6 hours) |
| `JWT_SECRET` | Server | *(dev fallback)* | Secret for HMAC-SHA256 signed captain session cookies/tokens |
| `GEMINI_API_KEY` | Server | *(optional)* | Google Gemini API key for AI Coach; falls back to `buildRuleBasedPlaybook` if unset |
| `GEMINI_MODEL` | Server | `gemini-2.5-flash` | Gemini model ID used by `aiCoachService.ts` |
| `NEXT_PUBLIC_API_URL` | Web | `http://localhost:4000` | Backend base URL baked into Next.js client requests & Socket.IO |

---

## Project Structure & Key Files

```text
Draft-Arena/
├── .github/workflows/
│   ├── ci.yml                     # CI: build:shared, prisma:generate, typecheck, test, build, test:e2e
│   └── sync-meta.yml              # Twice-weekly cron bot (0 3 * * 1,4 UTC) to sync live MLBB meta
├── docs/screenshots/              # 01-lobby.png .. 05-dashboard.png
├── e2e/draft-arena.spec.ts        # Playwright end-to-end draft flow tests
├── scripts/sync-heroes.mjs        # CLI meta snapshot updater for packages/shared/src/heroesData.json
├── packages/shared/               # @draft-arena/shared (pure TS engine, schemas & catalog)
│   ├── src/
│   │   ├── index.ts               # Public package barrel export
│   │   ├── types.ts               # Shared domain types
│   │   ├── schemas.ts             # Zod validation schemas
│   │   ├── socketContracts.ts     # Typed Socket.IO client/server events
│   │   ├── heroes.ts              # Live catalog accessors & snapshot helpers
│   │   ├── heroesData.json        # 133 MLBB heroes (Patch 2.1.18, Mythical Glory 7d)
│   │   ├── liveMetaSync.ts        # Upstream fetcher & snapshot merger
│   │   ├── itemCounters.ts        # Hero-to-counter-item recommendation engine
│   │   ├── draftEngine.ts         # Server-authoritative MPL/Ranked draft state machine
│   │   └── analyzer.ts            # Ban priority, pick score, lane assignment & DraftAnalysisReport
│   └── tests/                     # analyzer.test.ts, draftEngine.test.ts, metaSync.test.ts
├── apps/server/                   # @draft-arena/server (Express + Socket.IO + Prisma)
│   ├── prisma/
│   │   ├── schema.prisma          # PostgreSQL schema
│   │   └── seed.ts                # Database seed script
│   ├── src/
│   │   ├── index.ts               # Server entrypoint & lifecycle startup
│   │   ├── app.ts                 # Express app, REST routes & Socket.IO wiring
│   │   ├── repositories/draftRepository.ts  # InMemoryDraftRepository & PrismaDraftRepository
│   │   └── services/
│   │       ├── authService.ts     # scryptSync + timingSafeEqual auth & HMAC-SHA256 tokens
│   │       ├── roomManager.ts     # Room lifecycle, turn timers & AI Smart Bot orchestration
│   │       ├── metaSyncService.ts # 6h background MetaSyncService worker
│   │       └── aiCoachService.ts  # Gemini API playbook generator + buildRuleBasedPlaybook fallback
│   └── tests/server.test.ts       # REST + Socket.IO integration tests
├── apps/web/                      # @draft-arena/web (Next.js 15 App Router)
│   ├── src/
│   │   ├── lib/                   # api.ts, socket.ts, exportDraftCard.ts, soundEffects.ts
│   │   ├── components/            # Navbar, HeroBadge, DraftSlotColumn, RecommendationStrip,
│   │   │                          # DraftAnalysisPanel, DraftReplayPlayer, AiCoachPanel
│   │   └── app/                   # page.tsx, login/, dashboard/, heroes/, room/[code]/, draft/[code]/
│   └── vercel.json                # Vercel deployment configuration
├── docker-compose.yml             # PostgreSQL 16 + Server + Web local full-stack setup
├── playwright.config.ts           # Playwright E2E runner configuration
├── render.yaml                    # Render web service blueprint
└── DEPLOY.md                      # Free Neon + Render + Vercel production deployment guide
```

---

## Developer & AI Handoff Context (Invariants & Gotchas)

Read this section before modifying code or handing off to a new coding session:

1. **Always rebuild `@draft-arena/shared` after editing `packages/shared`**:
   `apps/server` and `apps/web` import the compiled output of `packages/shared`. Any change in `packages/shared/src/**` requires running `npm run build:shared` before `typecheck`, `test`, `build`, or runtime servers will see the update.
2. **Prisma client codegen**:
   Run `npm run prisma:generate -w @draft-arena/server` after a fresh `npm install` or after editing `apps/server/prisma/schema.prisma`, otherwise TypeScript and server builds will fail on `@prisma/client` types.
3. **Preserve the Repository pattern (`draftRepository.ts`)**:
   Keep zero-Docker `InMemoryDraftRepository` (`STORAGE_MODE=memory`) and `PrismaDraftRepository` (`STORAGE_MODE=prisma`) strictly compatible so CI, E2E tests, and local dev stay runnable without requiring a database.
4. **Live catalog state & test isolation**:
   `MetaSyncService` mutates the in-memory hero catalog at runtime (`AUTO_SYNC_META=true`). Automated tests run with `AUTO_SYNC_META=false` and restore catalog snapshots cleanly — never hardcode mutable hero stats assuming tests leave `heroes.ts` static.
5. **Cross-origin auth cookies vs Bearer fallback**:
   Production uses Vercel (web) + Render (API) on separate origins, so auth cookies require `SameSite=None; Secure` over HTTPS, with Bearer token fallback handled in `apps/web/src/lib/api.ts` and `authService.ts`.
6. **AI Coach works without an API key**:
   `aiCoachService.ts` uses `GEMINI_API_KEY` when present and automatically falls back to `buildRuleBasedPlaybook` when missing or rate-limited — never break that fallback path.
7. **`HeroBadge` image loading**:
   Preserve `priority` vs lazy image loading behavior in `apps/web/src/components/HeroBadge.tsx` so hero grid performance and LCP stay clean across 133 hero portraits.
8. **Playwright E2E & `.next` cache**:
   Playwright `webServer` builds/serves the app; if E2E fails unexpectedly after major route or shared package changes on Windows, remove `apps/web/.next` and re-run `npm run build:shared; npm run test:e2e`.
9. **Windows PowerShell note**:
   On Windows PowerShell 5.1, chain commands with `;` instead of `&&` (e.g., `npm run build:shared; npm test`).
