import express from "express"
import cors from "cors"
import Database from "better-sqlite3"
import path from "path"
import { fileURLToPath } from "url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const db = new Database("tournament.db")

app.use(cors())
app.use(express.json())

// ── Schema ──────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS tournaments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    format TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    draws INTEGER NOT NULL DEFAULT 0,
    points REAL NOT NULL DEFAULT 0,
    eliminated INTEGER NOT NULL DEFAULT 0,
    seed INTEGER
  );

  CREATE TABLE IF NOT EXISTS matches (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    round INTEGER NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    player1_id INTEGER REFERENCES players(id),
    player2_id INTEGER REFERENCES players(id),
    winner_id INTEGER REFERENCES players(id),
    result TEXT NOT NULL DEFAULT 'pending',
    next_match_id INTEGER REFERENCES matches(id),
    is_losers_round INTEGER NOT NULL DEFAULT 0
  );
`)

// ── Helpers ──────────────────────────────────────────────────────────────────
function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5)
}

function nextPow2(n: number) {
  let p = 1
  while (p < n) p *= 2
  return p
}

// ── Tournament routes ─────────────────────────────────────────────────────────
app.get("/api/tournaments", (_req, res) => {
  const rows = db.prepare(`
    SELECT t.*, COUNT(p.id) as player_count
    FROM tournaments t
    LEFT JOIN players p ON p.tournament_id = t.id
    GROUP BY t.id
    ORDER BY t.created_at DESC
  `).all()
  res.json(rows)
})

app.post("/api/tournaments", (req, res) => {
  const { name, format } = req.body
  if (!name || !format) return res.status(400).json({ error: "name and format required" })
  const result = db.prepare("INSERT INTO tournaments (name, format) VALUES (?, ?)").run(name, format)
  res.status(201).json({ id: result.lastInsertRowid })
})

app.get("/api/tournaments/:id", (req, res) => {
  const t = db.prepare("SELECT * FROM tournaments WHERE id = ?").get(req.params.id) as any
  if (!t) return res.status(404).json({ error: "Not found" })
  const players = db.prepare("SELECT * FROM players WHERE tournament_id = ? ORDER BY seed ASC, id ASC").all(req.params.id)
  const matches = db.prepare("SELECT * FROM matches WHERE tournament_id = ? ORDER BY round ASC, position ASC").all(req.params.id) as any[]
  res.json({ ...t, players, matches })
})

app.delete("/api/tournaments/:id", (req, res) => {
  db.prepare("DELETE FROM tournaments WHERE id = ?").run(req.params.id)
  res.json({ success: true })
})

// ── Player routes ─────────────────────────────────────────────────────────────
app.post("/api/tournaments/:id/players", (req, res) => {
  const { name } = req.body
  if (!name) return res.status(400).json({ error: "name required" })
  const t = db.prepare("SELECT * FROM tournaments WHERE id = ?").get(req.params.id) as any
  if (!t) return res.status(404).json({ error: "Not found" })
  if (t.status !== "draft") return res.status(400).json({ error: "Tournament already started" })
  const result = db.prepare("INSERT INTO players (tournament_id, name) VALUES (?, ?)").run(req.params.id, name)
  res.status(201).json({ id: result.lastInsertRowid, name })
})

app.delete("/api/tournaments/:id/players/:pid", (req, res) => {
  db.prepare("DELETE FROM players WHERE id = ? AND tournament_id = ?").run(req.params.pid, req.params.id)
  res.json({ success: true })
})

// ── Start tournament (generate matches) ───────────────────────────────────────
app.post("/api/tournaments/:id/start", (req, res) => {
  const tid = Number(req.params.id)
  const t = db.prepare("SELECT * FROM tournaments WHERE id = ?").get(tid) as any
  if (!t) return res.status(404).json({ error: "Not found" })
  if (t.status !== "draft") return res.status(400).json({ error: "Already started" })

  const players = db.prepare("SELECT * FROM players WHERE tournament_id = ?").all(tid) as any[]
  if (players.length < 2) return res.status(400).json({ error: "Need at least 2 players" })

  const { seeds } = (req.body ?? {}) as { seeds?: number[] }
  const ordered = seeds?.length
    ? seeds.map((pid) => players.find((p) => p.id === pid)!).filter(Boolean)
    : shuffle(players)

  // Apply seeds
  const setSeed = db.prepare("UPDATE players SET seed = ? WHERE id = ?")
  ordered.forEach((p, i) => setSeed.run(i + 1, p.id))

  db.prepare("UPDATE tournaments SET status = 'active' WHERE id = ?").run(tid)

  if (t.format === "single_elimination" || t.format === "double_elimination") {
    generateSingleElim(tid, ordered)
  } else if (t.format === "round_robin" || t.format === "double_round_robin") {
    generateRoundRobin(tid, ordered, t.format === "double_round_robin")
  } else if (t.format === "swiss") {
    generateSwissRound(tid, ordered, 1)
  }

  res.json({ success: true })
})

// ── Match result ───────────────────────────────────────────────────────────────
app.put("/api/matches/:id", (req, res) => {
  const match = db.prepare("SELECT * FROM matches WHERE id = ?").get(req.params.id) as any
  if (!match) return res.status(404).json({ error: "Not found" })

  const tid = match.tournament_id
  const format = (db.prepare("SELECT format FROM tournaments WHERE id = ?").get(tid) as any).format
  const isElim = format === "single_elimination" || format === "double_elimination"

  const { result } = req.body as { result: "player1" | "player2" | "draw" }

  // Knockout matches must be decisive — a draw is resolved by tiebreak/playoff, never advances no one.
  if (isElim && result === "draw") {
    return res.status(400).json({ error: "Elimination matches can't end in a draw — enter the tiebreak winner." })
  }

  // A decided match is locked, EXCEPT an elimination match stuck on a draw, which we allow to be corrected.
  const correctingDraw = isElim && match.result === "draw"
  if (match.result !== "pending" && !correctingDraw) {
    return res.status(400).json({ error: "Already decided" })
  }

  // Reverse the prior draw's score effect before applying the new decisive result.
  if (correctingDraw) {
    db.prepare("UPDATE players SET draws = draws - 1, points = points - 0.5 WHERE id IN (?, ?)").run(match.player1_id, match.player2_id)
  }

  const winnerId = result === "player1" ? match.player1_id : result === "player2" ? match.player2_id : null
  const loserId = winnerId === match.player1_id ? match.player2_id : match.player1_id

  db.prepare("UPDATE matches SET result = ?, winner_id = ? WHERE id = ?").run(result, winnerId, match.id)

  // Update scores
  if (result === "draw") {
    db.prepare("UPDATE players SET draws = draws + 1, points = points + 0.5 WHERE id IN (?, ?)").run(match.player1_id, match.player2_id)
  } else if (winnerId) {
    db.prepare("UPDATE players SET wins = wins + 1, points = points + 1 WHERE id = ?").run(winnerId)
    db.prepare("UPDATE players SET losses = losses + 1 WHERE id = ?").run(loserId)
  }

  if (format === "single_elimination" || format === "double_elimination") {
    // Advance the winner into the next round (skipped for the final, which has no next match).
    if (match.next_match_id && winnerId) {
      advanceWinner(winnerId, match.next_match_id, match.position)
    }
    // Eliminate the loser regardless of whether a next match exists, so the final completes too.
    if (loserId && format === "single_elimination") {
      db.prepare("UPDATE players SET eliminated = 1 WHERE id = ?").run(loserId)
    }
  }

  // Check round completion
  const pendingInRound = (db.prepare("SELECT COUNT(*) as c FROM matches WHERE tournament_id = ? AND round = ? AND result = 'pending'").get(tid, match.round) as any).c

  if (pendingInRound === 0 && format === "swiss") {
    const roundsDone = match.round
    const totalPlayers = (db.prepare("SELECT COUNT(*) as c FROM players WHERE tournament_id = ?").get(tid) as any).c
    const maxRounds = Math.ceil(Math.log2(totalPlayers))
    if (roundsDone < maxRounds) {
      const players = db.prepare("SELECT * FROM players WHERE tournament_id = ? ORDER BY points DESC, wins DESC").all(tid) as any[]
      generateSwissRound(tid, players, roundsDone + 1)
    } else {
      db.prepare("UPDATE tournaments SET status = 'completed' WHERE id = ?").run(tid)
    }
  }

  // Check if elim tournament is over
  if (format === "single_elimination" || format === "double_elimination") {
    const remaining = (db.prepare("SELECT COUNT(*) as c FROM players WHERE tournament_id = ? AND eliminated = 0").get(tid) as any).c
    if (remaining <= 1) {
      db.prepare("UPDATE tournaments SET status = 'completed' WHERE id = ?").run(tid)
    }
  }

  // Check round robin completion
  if (format === "round_robin" || format === "double_round_robin") {
    const pending = (db.prepare("SELECT COUNT(*) as c FROM matches WHERE tournament_id = ? AND result = 'pending'").get(tid) as any).c
    if (pending === 0) {
      db.prepare("UPDATE tournaments SET status = 'completed' WHERE id = ?").run(tid)
    }
  }

  res.json({ success: true })
})

// ── Bracket generators ─────────────────────────────────────────────────────────

// Place a winner into the correct slot of their next match. Even bracket positions
// feed player1 of the parent, odd positions feed player2 — keeps the tree ordered.
function advanceWinner(winnerId: number, nextMatchId: number, childPosition: number) {
  const slot = childPosition % 2 === 0 ? "player1_id" : "player2_id"
  db.prepare(`UPDATE matches SET ${slot} = ? WHERE id = ?`).run(winnerId, nextMatchId)
}

// Standard single-elimination seed order for a bracket of `size` (a power of two).
// Returns seed numbers (1..size) in slot order so that, with fewer real players than
// slots, byes fall to the top seeds and are spread across the bracket.
function seedSlots(size: number): number[] {
  let order = [1, 2]
  while (order.length < size) {
    const sum = order.length * 2 + 1
    const next: number[] = []
    for (const s of order) { next.push(s); next.push(sum - s) }
    order = next
  }
  return order
}

function generateSingleElim(tid: number, players: any[]) {
  const size = nextPow2(players.length)
  // Map seed slots to player ids; seeds beyond the player count become byes (null).
  const slots: (number | null)[] = seedSlots(size).map((seed) =>
    seed <= players.length ? players[seed - 1].id : null
  )

  const totalRounds = Math.log2(size)
  const matchIdsByRound: number[][] = []

  for (let r = 0; r < totalRounds; r++) {
    const count = size / Math.pow(2, r + 1)
    const ids: number[] = []
    for (let i = 0; i < count; i++) {
      const p1 = r === 0 ? slots[i * 2] : null
      const p2 = r === 0 ? slots[i * 2 + 1] : null
      // A bye is exactly one player present (standard seeding never pairs null vs null).
      const isBye = r === 0 && (p1 === null) !== (p2 === null)
      const res = db.prepare(
        "INSERT INTO matches (tournament_id, round, position, player1_id, player2_id, result) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(tid, r + 1, i, p1, p2, isBye ? "bye" : "pending")
      ids.push(Number(res.lastInsertRowid))

      if (isBye) {
        const winnerId = (p1 ?? p2)!
        db.prepare("UPDATE matches SET winner_id = ? WHERE id = ?").run(winnerId, res.lastInsertRowid)
        db.prepare("UPDATE players SET wins = wins + 1, points = points + 1 WHERE id = ?").run(winnerId)
      }
    }
    matchIdsByRound.push(ids)
  }

  // Wire next_match_id
  for (let r = 0; r < matchIdsByRound.length - 1; r++) {
    matchIdsByRound[r].forEach((id, i) => {
      const parentIdx = Math.floor(i / 2)
      db.prepare("UPDATE matches SET next_match_id = ? WHERE id = ?").run(matchIdsByRound[r + 1][parentIdx], id)
    })
  }

  // Propagate bye winners into the next round so they appear immediately.
  for (let i = 0; i < matchIdsByRound[0].length; i++) {
    const m = db.prepare("SELECT * FROM matches WHERE id = ?").get(matchIdsByRound[0][i]) as any
    if (m.result === "bye" && m.winner_id && m.next_match_id) {
      advanceWinner(m.winner_id, m.next_match_id, m.position)
    }
  }
}

function generateRoundRobin(tid: number, players: any[], double: boolean) {
  const list = [...players]
  if (list.length % 2 !== 0) list.push({ id: null, name: "BYE" })
  const n = list.length
  const rounds = n - 1

  for (let r = 0; r < (double ? rounds * 2 : rounds); r++) {
    const rr = r % rounds
    const swapped = r >= rounds
    for (let i = 0; i < n / 2; i++) {
      const a = list[i]
      const b = list[n - 1 - i]
      const p1 = swapped ? b : a
      const p2 = swapped ? a : b
      if (p1.id === null || p2.id === null) continue
      const bye = p2.id === null || p1.id === null
      db.prepare(
        "INSERT INTO matches (tournament_id, round, position, player1_id, player2_id, result) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(tid, r + 1, i, p1.id, p2.id === null ? null : p2.id, bye ? "bye" : "pending")
    }
    // Rotate
    const fixed = list[0]
    const rotating = list.slice(1)
    rotating.unshift(rotating.pop()!)
    list.splice(0, list.length, fixed, ...rotating)
  }
}

function generateSwissRound(tid: number, players: any[], roundNum: number) {
  const priorMatches = db.prepare("SELECT player1_id, player2_id FROM matches WHERE tournament_id = ?").all(tid) as any[]
  const played = new Set(priorMatches.map((m: any) => [m.player1_id, m.player2_id].sort().join("-")))

  const available = [...players.map((p) => p.id)]
  let pos = 0
  while (available.length > 1) {
    const p1 = available.shift()!
    const idx = available.findIndex((p2) => !played.has([p1, p2].sort().join("-")))
    const p2 = available.splice(idx >= 0 ? idx : 0, 1)[0]
    db.prepare("INSERT INTO matches (tournament_id, round, position, player1_id, player2_id) VALUES (?, ?, ?, ?, ?)").run(tid, roundNum, pos++, p1, p2)
  }
  if (available.length === 1) {
    db.prepare("INSERT INTO matches (tournament_id, round, position, player1_id, result) VALUES (?, ?, ?, ?, 'bye')").run(tid, roundNum, pos, available[0])
  }
}

// ── Serve built frontend in production ────────────────────────────────────────
app.use(express.static(path.join(__dirname, "dist")))
app.get("/{*path}", (_req, res) => res.sendFile(path.join(__dirname, "dist", "index.html")))

const PORT = 3001
app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`))
