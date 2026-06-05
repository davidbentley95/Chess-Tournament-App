# Chess Tournament App

A simple web app for running chess tournaments. Create a tournament, add players, and
track results through a live bracket — no login required.

Supports five formats:

- **Single Elimination** — lose once, you're out
- **Double Elimination** — two losses to be eliminated
- **Round Robin** — everyone plays everyone once
- **Double Round Robin** — everyone plays everyone twice
- **Swiss** — players paired by score each round

Plus a summary dashboard (leader, rounds remaining, players active, status) and a standings
table that updates as you enter results.

## Tech stack

- **Frontend:** Vite + React + TypeScript, vanilla CSS — runs on port **3000**
- **Backend:** Express + SQLite (`better-sqlite3`) — runs on port **3001**
- One command (`npm run dev`) starts both together.

## Prerequisites

- **Node.js 20+** (includes `npm`) — download from [nodejs.org](https://nodejs.org)
- Ports **3000** and **3001** free on your machine

## Quick start

```bash
git clone <repo-url>
cd tournament_app
npm install
npm run dev
```

Then open **http://localhost:3000** in your browser.

`npm install` may take a minute the first time — `better-sqlite3` is a native module that
compiles or downloads a prebuilt binary for your OS.

## How to use it

1. Click **+ New Tournament**, give it a name, and pick a format.
2. Add players by name (you need at least 2).
3. Click **Start Tournament** to generate the bracket.
4. Click **Enter result** on a match to record who won (or a draw, in Round Robin / Swiss).
5. The bracket, summary cards, and standings update automatically.

A few rules the app enforces, matching standard tournament practice:

- **Elimination matches can't end in a draw** — knockout games are decisive (resolved by a
  tiebreak winner). Draws are only allowed in Round Robin and Swiss, where they score ½ point.
- **Byes** are given to the top seeds when the player count isn't a power of two, and a player
  with a bye advances to the next round automatically.

## The database

The app stores everything in a local SQLite file, `tournament.db`, created automatically in the
project root on first run. A few notes:

- This file is **git-ignored** — each person who clones the repo gets their own separate data.
  You and a friend running it on different machines won't see each other's tournaments.
- To **reset to a clean slate**, stop the app, delete `tournament.db`, and restart.

## Available scripts

| Command            | What it does                                          |
| ------------------ | ----------------------------------------------------- |
| `npm run dev`      | Start backend + frontend together (use this)          |
| `npm run dev:server` | Start only the Express/SQLite backend (port 3001)   |
| `npm run dev:client` | Start only the Vite frontend (port 3000)            |
| `npm run build`    | Type-check and build the frontend for production      |
| `npm run preview`  | Preview the production build locally                  |

## Troubleshooting

- **Page won't load / "failed to connect":** make sure `npm run dev` is running and shows both
  `Server running at http://localhost:3001` and the Vite `Local: http://localhost:3000` line.
- **Port already in use:** something else is on 3000 or 3001. Close the other process (or any
  stale `node` process) and try again.
- **`better-sqlite3` build error on `npm install`:** your machine may be missing C++ build
  tools. On Windows, installing the latest Node.js LTS usually fixes it; otherwise install the
  "Desktop development with C++" workload from Visual Studio Build Tools.

## Project structure

```
server.ts              Express API + SQLite + bracket generation
src/
  App.tsx              Tournament list + create flow
  api.ts               Frontend API client
  types.ts             Shared TypeScript types
  index.css            All styles (vanilla CSS)
  components/
    TournamentDetail.tsx   Bracket page (summary, bracket, standings)
    EliminationBracket.tsx Single/double elimination tree
    RoundRobinView.tsx     Round robin cross-table
    SwissView.tsx          Swiss rounds accordion
    SummaryStrip.tsx       Top summary cards
    ResultModal.tsx        Enter-result dialog
```
