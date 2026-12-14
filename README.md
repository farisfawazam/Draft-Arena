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
- **Full Verification & CI**: 20 Vitest unit & REST/Socket.IO integration tests, Playwright E2E browser tests, multi-stage Dockerfiles, and GitHub Actions CI.

---

## Quickstart (Zero-Docker Local Memory Mode)

```bash
npm install
npm run build:shared
npm run prisma:generate -w @draft-arena/server
npm run dev
```

- **Web UI**: `http://localhost:3000`
- **API & WebSocket Server**: `http://localhost:4000`

## Full Stack with PostgreSQL & Docker

```bash
docker compose up --build
```

Starts PostgreSQL 16, pushes the Prisma schema, seeds the 133-hero catalog, and boots both `@draft-arena/server` and `@draft-arena/web`.

## Free Production Deployment (Neon + Render + Vercel)

See the full step-by-step guide in [DEPLOY.md](DEPLOY.md) (uses [render.yaml](render.yaml) and [apps/web/vercel.json](apps/web/vercel.json)).

- **Draft Replay & Web Audio SFX**: Step-by-step replay scrubber on `/draft/[code]` plus synthesized ban/lock/countdown audio cues (with mute toggle).
- **AI Coach Match Playbook**: Generates early-game, mid/late, teamfight, and MVP strategy via Gemini API (`GEMINI_API_KEY`) with automatic local Tactical Rule Engine fallback.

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
