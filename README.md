# DraftArena — Real-Time MLBB Draft Pick Simulator & Counter Analyzer

[![CI](https://github.com/farisfawazam/Draft-Arena/actions/workflows/ci.yml/badge.svg)](https://github.com/farisfawazam/Draft-Arena/actions/workflows/ci.yml)
[![Auto-Sync MLBB Meta](https://github.com/farisfawazam/Draft-Arena/actions/workflows/sync-meta.yml/badge.svg)](https://github.com/farisfawazam/Draft-Arena/actions/workflows/sync-meta.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-Realtime-010101?logo=socketdotio&logoColor=white)
![Neon](https://img.shields.io/badge/Neon-Postgres%20%2B%20Functions-00E599?logo=postgresql&logoColor=black)
![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?logo=playwright&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

A production-grade full-stack TypeScript monorepo for simulating **Mobile Legends: Bang Bang (MLBB)** 5v5 draft picks in real time — featuring a **Broadcast Slate & Brass** mobile-first responsive UI (desktop top lock-in console + double-click quick lock, mobile compact 5v5 tracker + sticky lock-in bar), a **Hybrid Gemini AI Smart DraftBot** (`gemini-3.1-flash-lite` + heuristic fallback), live Mythical Glory patch auto-sync (all **133 heroes**), server-authoritative turn timers, counter & item build analysis, PNG draft card export, an AI Coach Playbook, captain authentication with a personal analytics dashboard, and zero-credit-card cloud deployment on **Neon + Vercel**.

---

## Visual Showcase

### 1. Live In-Game MLBB Draft Arena & Top Quick-Lock Console
![Live Draft Arena](docs/screenshots/02-live-draft.png)
*Broadcast Slate & Brass 3-zone header (Blue/Red ban bars + turn timer), mirrored 5v5 pick banners, top-of-console `Lock In` bar with `2× click / Enter` quick lock, and 2×2 Smart Counter & Synergy recommendations (`Nolan` hovered during Pick Phase).*

### 2. Executive Draft Verdict & Team Breakdown
![Draft Verdict and Breakdown](docs/screenshots/03-draft-verdict.png)
*Post-draft `/draft/[code]` report with 5v5 lineup + bans summary, Team Grades (`S`–`C`), Win Conditions, Biggest Threats, Key Counter Matchups, Recommended Counter Items, Draft Replay scrubber, AI Coach Playbook, and 1-click PNG Card export.*

### 3. Lobby (`vs Smart Bot`, `Solo Sandbox`, `2-Captain Live`)
![Arena Lobby](docs/screenshots/01-lobby.png)
*Configure MPL 10-Ban or Ranked 6-Ban rulesets, Blue/Red side, Pro/Normal Bot difficulty, turn timers, Glory Ban Priority radar, or join live rooms as a spectator.*

### 4. Live Mythical Glory Tier List & Counter Encyclopedia (133 Heroes)
![Heroes Tier List](docs/screenshots/04-heroes-meta.png)
*Filter all 133 MLBB heroes by Lane, Role, Tier, or sort metric with instant scouting radar stats and sticky mobile bar support.*

### 5. Captain Account & Personal Analytics Dashboard
![Captain Dashboard](docs/screenshots/05-dashboard.png)
*Track personal match history, completed drafts, average draft edge, most picked/banned heroes, and jump back into live rooms or verdict breakdowns.*

### 6. Mobile-First Responsive Draft Arena (`390×844`)
![Mobile Responsive Draft Arena](docs/screenshots/06-mobile-draft.png)
*Side-by-side compact ban strip, 1-row `B1–B5 vs R5–R1` pick tracker, priority hero grid placement, swipeable horizontal Lane/Role filter bars, and a sticky bottom `Lock In` bar with zero horizontal overflow.*

---

## Architecture

```mermaid
flowchart LR
  Web["Next.js 15 App (apps/web)"] <-->|"Native WS (/ws) & REST (Prod)"| NeonFn["Neon Functions Hono + WS (functions/api)"]
  Web <-->|"Socket.IO & REST (Local / Docker / Render)"| Server["Express + Socket.IO (apps/server)"]
  Web -->|"Imports pure domain logic"| Shared["@draft-arena/shared (Engine + Analyzer)"]
  NeonFn -->|"Imports schemas & engine"| Shared
  Server -->|"Imports schemas & engine"| Shared
  NeonFn -->|"pg / Prisma schema"| DB[("Neon PostgreSQL 16 / InMemory")]
  Server -->|"Prisma or InMemory Repository"| DB
  NeonFn -.->|"Pro Bot + Playbook"| Gemini["Gemini API (gemini-3.1-flash-lite)"]
  Server -.->|"Pro Bot + Playbook"| Gemini
  Sync["MetaSyncService (6h Worker) + GitHub Cron"] -->|"Fetches live Glory stats"| Upstream["arena.rone.dev (Official MLBB Stats)"]
  Sync -->|"Updates live catalog & DB"| Server
```

---

## Engineering Highlights

- **Broadcast Slate & Brass Responsive UI & Ergonomics**: Desktop places the `Lock In Ban` / `Lock In Pick` action bar directly at the top of the Center Console alongside `2× click` / `Enter` quick lock to eliminate long mouse travel. Mobile (`< xl`) collapses headers, adds a 1-row 5v5 pick tracker, surfaces the Hero Pool first with swipeable `.no-scrollbar` Lane/Role filters, and pins a sticky bottom Lock-In bar (`0` horizontal overflow verified at `390×844` and `1280×800`).
- **Hybrid Gemini AI Smart DraftBot (`aiBotService.ts`)**: In `Pro Bot` mode with `GEMINI_API_KEY` set, evaluates the top 14 legal heuristic candidates using `gemini-3.1-flash-lite` (with automatic `404`/`503` model fallback across `gemini-flash-lite-latest` and `gemini-3-flash-preview`), falling back cleanly to the deterministic `chooseBotHero` heuristic in `Normal` mode, offline dev, or rate limits.
- **Dual-Transport Realtime (`socket.ts`) + Neon Functions (`functions/api/index.ts`)**: Production deploys serverless Node.js endpoints and native WebSockets (`/ws`) onto Neon Compute via Hono + `@neon/serverless`, while `apps/web/src/lib/socket.ts` automatically switches between native `/ws` (for `*.neon.tech`) and Socket.IO (for local/Docker/Render).
- **Strict TypeScript Monorepo (`packages/shared`, `apps/server`, `apps/web`)**: Zero-IO pure domain package shared across frontend & backend (`strict: true`, `noUncheckedIndexedAccess: true`), eliminating contract drift.
- **Server-Authoritative Draft State Machine**: Enforces authentic **MPL Tournament 10-Ban** (20 steps) and **Ranked 6-Ban** (16 steps) turn orders, validates captain tokens, handles server-side turn timers, and automates AI Smart Bot hover & lock sequences.
- **2-Layer Live Meta Auto-Sync**:
  - **Runtime Background Worker (`MetaSyncService`)**: Automatically fetches live Mythical Glory (7d) win/pick/ban rates, patch versions, and newly released heroes every 6 hours (`POST /api/meta/sync` for manual trigger).
  - **GitHub Actions Cron Bot (`.github/workflows/sync-meta.yml`)**: Runs twice weekly (`0 3 * * 1,4` UTC), runs tests, and commits updated snapshots automatically.
- **Phase-Aware Counter, Verdict & Item Engine**: Scores `S+` ban priorities during Ban Phase; evaluates counter matchups, synergies, damage balance, optimal 5-lane assignment (`EXP`, `Jungle`, `Mid`, `Gold`, `Roam`), team grades, win conditions, and counter-item builds during Pick Phase.
- **Auth & Repository Abstraction**: Password hashing via Node `scryptSync` + `timingSafeEqual` and HMAC-SHA256 signed session tokens (`httpOnly` cookie + Bearer fallback), backed by interchangeable `InMemoryDraftRepository` and `PrismaDraftRepository`.
- **Draft Replay & Web Audio SFX**: Step-by-step replay scrubber (`DraftReplayPlayer`) on `/draft/[code]` plus synthesized ban/lock/countdown Web Audio cues (`soundEffects.ts`) with mute toggle.
- **AI Coach Match Playbook (`aiCoachService.ts`)**: Generates early-game, mid/late, teamfight, and MVP strategy via Gemini API (`gemini-3.1-flash-lite` with the same `404`/`503` fallback chain) with automatic local Tactical Rule Engine fallback (`buildRuleBasedPlaybook`).
- **Full Verification & CI**: **22/22** Vitest unit & REST/Socket.IO integration tests (`14` in `packages/shared`, `8` in `apps/server`), **2/2** Playwright Chromium E2E tests, multi-stage Dockerfiles, and GitHub Actions CI.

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

## Free Production Deployment (Neon Functions + Vercel — No Credit Card)

DraftArena ships ready for zero-cost cloud hosting with **zero credit card required**:
- **Backend + DB**: Neon PostgreSQL + Neon Functions ([neon.ts](neon.ts), [functions/api/index.ts](functions/api/index.ts)) deployed with `npm run build:shared; neon deploy --env .env`
- **Frontend**: Vercel Next.js 15 app ([apps/web/vercel.json](apps/web/vercel.json)) with `Root Directory` set to `apps/web` and `NEXT_PUBLIC_API_URL` pointed to your Neon Function URL (automatic native `/ws` WebSocket transport).

See the full step-by-step instructions (for both **Option A: Neon Functions + Vercel** and **Option B: Neon + Render + Vercel**) in [DEPLOY.md](DEPLOY.md).

---

## API & WebSocket Contracts

| Endpoint / Event | Purpose |
| --- | --- |
| `GET /health` | Server health, `storageMode` (`memory` / `prisma`), `dbOk`, `patchVersion`, `heroCount`, and `aiBotEnabled` |
| `GET /api/heroes?q=&lane=&role=&tier=&sortBy=` | Filter & sort 133-hero catalog + live patch meta snapshot |
| `GET /api/meta/status` / `POST /api/meta/sync` | Inspect background auto-sync status or trigger immediate patch sync |
| `POST /api/auth/register` / `login` / `logout` / `GET /api/auth/me` | Captain account authentication (`scrypt` + HMAC session token) |
| `GET /api/dashboard` / `DELETE /api/dashboard/drafts/:code` | Personal draft analytics, favorite heroes, and saved draft management |
| `POST /api/rooms` / `GET /api/rooms/:code` | Create room (`bot` / `solo` / `versus`) and fetch live state + `DraftAnalysisReport` |
| `POST /api/rooms/:code/coach` | Generate AI Coach Playbook (Gemini API or `buildRuleBasedPlaybook` fallback) |
| `GET /api/drafts` / `POST /api/analyze` | List recent completed drafts / stateless lineup evaluation |
| `room:join` / `room:ready` / `room:hover` / `room:lock` / `room:rematch` | Real-time draft synchronization & bot automation over Socket.IO or Neon Functions native WebSocket (`/ws`) |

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

Verified baseline: `typecheck` clean across all 3 workspaces, **22/22** Vitest tests (`14` in `packages/shared`, `8` in `apps/server`), Next.js production build (`7` routes), and **2/2** Playwright Chromium E2E tests (`e2e/draft-arena.spec.ts`).

---

## Environment Variables Reference

Copy `.env.example` to `.env` for local overrides:

| Variable | Scope | Default | Description |
| --- | --- | --- | --- |
| `PORT` | Server | `4000` | Express + Socket.IO HTTP port |
| `CORS_ORIGIN` | Server | `http://localhost:3000` | Comma-separated allowed frontend origins |
| `NEON_CORS_ORIGIN` | Neon Function | `*` | Allowed frontend origin injected into `functions/api` via `neon.ts` |
| `STORAGE_MODE` | Server | `memory` | `memory` (zero-DB local mode) or `prisma` (PostgreSQL persistence) |
| `DATABASE_URL` | Server / Neon | `postgresql://postgres:postgres@localhost:5432/draftarena?schema=public` | PostgreSQL connection string when `STORAGE_MODE=prisma` |
| `AUTO_SYNC_META` | Server | `true` (`false` in tests) | Enable 6h background Mythical Glory patch sync |
| `META_SYNC_INTERVAL_MS` | Server | `21600000` | Auto-sync interval in ms (`21600000` = 6 hours) |
| `JWT_SECRET` | Server / Neon | *(dev fallback)* | Secret for HMAC-SHA256 signed captain session cookies/tokens |
| `GEMINI_API_KEY` | Server / Neon | *(optional)* | Google Gemini API key powering Hybrid Smart DraftBot (`Pro` mode) + AI Coach Playbook; falls back to heuristic bot & `buildRuleBasedPlaybook` if unset |
| `GEMINI_MODEL` | Server / Neon | `gemini-3.1-flash-lite` | Primary Gemini model ID used by `aiCoachService.ts` (and fallback default for DraftBot) |
| `GEMINI_BOT_MODEL` | Server / Neon | `gemini-3.1-flash-lite` | Optional Gemini model override dedicated to `aiBotService.ts` |
| `NEXT_PUBLIC_API_URL` | Web | `http://localhost:4000` | Backend base URL baked into Next.js client requests & realtime socket |
| `NEXT_PUBLIC_REALTIME_TRANSPORT` | Web | *(auto)* | Optional `'ws'` or `'socketio'` override; auto-uses native WebSocket (`/ws`) when `NEXT_PUBLIC_API_URL` targets `*.neon.tech` |

---

## Project Structure & Key Files

```text
Draft-Arena/
├── .github/workflows/
│   ├── ci.yml                     # CI: build:shared, prisma:generate, typecheck, test, build, test:e2e
│   └── sync-meta.yml              # Twice-weekly cron bot (0 3 * * 1,4 UTC) to sync live MLBB meta
├── docs/screenshots/              # 01-lobby.png .. 06-mobile-draft.png
├── e2e/draft-arena.spec.ts        # Playwright end-to-end draft flow tests
├── functions/api/
│   └── index.ts                   # Neon Functions serverless Hono API + WebSocket (/ws) runtime
├── scripts/sync-heroes.mjs        # CLI meta snapshot updater for packages/shared/src/heroesData.json
├── packages/shared/               # @draft-arena/shared (pure TS engine, schemas & catalog)
│   ├── src/
│   │   ├── index.ts               # Public package barrel export
│   │   ├── types.ts               # Shared domain types
│   │   ├── schemas.ts             # Zod validation schemas
│   │   ├── socketContracts.ts     # Typed Socket.IO & WS client/server events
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
│   │       ├── aiBotService.ts    # Hybrid Gemini Pro DraftBot + chooseBotHero heuristic fallback
│   │       └── aiCoachService.ts  # Gemini API playbook generator + buildRuleBasedPlaybook fallback
│   └── tests/server.test.ts       # REST + Socket.IO integration tests
├── apps/web/                      # @draft-arena/web (Next.js 15 App Router)
│   ├── src/
│   │   ├── lib/                   # api.ts, socket.ts (Socket.IO + WS /ws), exportDraftCard.ts, soundEffects.ts
│   │   ├── components/            # Navbar, HeroBadge, DraftSlotColumn, RecommendationStrip,
│   │   │                          # DraftAnalysisPanel, DraftReplayPlayer, AiCoachPanel
│   │   └── app/                   # page.tsx, login/, dashboard/, heroes/, room/[code]/, draft/[code]/
│   └── vercel.json                # Vercel deployment build command (builds @draft-arena/shared first)
├── neon.ts                        # Neon Functions service declaration & runtime config
├── docker-compose.yml             # PostgreSQL 16 + Server + Web local full-stack setup
├── playwright.config.ts           # Playwright E2E runner configuration
├── render.yaml                    # Optional Render web service blueprint
└── DEPLOY.md                      # Free Neon + Vercel (and Render) production deployment guide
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
5. **Cross-origin auth cookies, Bearer fallback & dual WS transport**:
   Production runs Vercel (`apps/web`) against Neon Functions or Render (`functions/api` / `apps/server`) on separate origins, so auth cookies require `SameSite=None; Secure` over HTTPS, with Bearer token fallback handled in `apps/web/src/lib/api.ts`, `authService.ts`, and `functions/api/index.ts`. Realtime transport auto-switches between Socket.IO and native `/ws` in `apps/web/src/lib/socket.ts`.
6. **AI Smart DraftBot & AI Coach work without an API key**:
   Both `aiBotService.ts` and `aiCoachService.ts` use `GEMINI_API_KEY` (`gemini-3.1-flash-lite` + `404`/`503` fallback chain) when available and automatically fall back to `chooseBotHero` / `buildRuleBasedPlaybook` when missing or rate-limited — never break those fallback paths. `playwright.config.ts` intentionally sets `GEMINI_API_KEY: ''` for deterministic offline E2E runs.
7. **`HeroBadge` image loading**:
   Preserve `priority` vs lazy image loading behavior in `apps/web/src/components/HeroBadge.tsx` (and keep `priority={false}` on secondary mobile pick strips) so hero grid performance, LCP, and E2E `fetchpriority="high"` checks stay clean across 133 hero portraits.
8. **Playwright E2E & `.next` cache**:
   Playwright `webServer` builds/serves the app; if E2E fails unexpectedly after major route or shared package changes on Windows, remove `apps/web/.next` and re-run `npm run build:shared; npm run test:e2e`.
9. **Windows PowerShell note**:
   On Windows PowerShell 5.1, chain commands with `;` instead of `&&` (e.g., `npm run build:shared; npm test`).
10. **Keep `functions/api/index.ts` in sync with `apps/server`**:
    `functions/api/index.ts` is the standalone Neon Functions Hono + WebSocket runtime. Whenever backend routes, draft/bot logic, or Gemini AI prompt/model settings change, mirror updates there and redeploy via `npm run build:shared; neon deploy --env .env` (Vercel automatically rebuilds `@draft-arena/shared` via `apps/web/package.json` `prebuild` and `apps/web/vercel.json`).
