import { useState, useEffect, useCallback } from "react"
import type { Tournament, Player } from "../types"
import { FORMAT_LABELS } from "../types"
import { api } from "../api"
import SummaryStrip from "./SummaryStrip"
import EliminationBracket from "./EliminationBracket"
import RoundRobinView from "./RoundRobinView"
import SwissView from "./SwissView"

interface Props {
  id: number
  onBack: () => void
}

export default function TournamentDetail({ id, onBack }: Props) {
  const [tournament, setTournament] = useState<Tournament | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [addName, setAddName] = useState("")
  const [addError, setAddError] = useState("")
  const [starting, setStarting] = useState(false)

  const load = useCallback(async () => {
    try {
      const t = await api.getTournament(id)
      setTournament(t)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { load() }, [load])

  async function addPlayer(e: React.FormEvent) {
    e.preventDefault()
    const name = addName.trim()
    if (!name) return
    setAddError("")
    try {
      await api.addPlayer(id, name)
      setAddName("")
      load()
    } catch (e: any) {
      setAddError(e.message)
    }
  }

  async function removePlayer(pid: number) {
    try {
      await api.removePlayer(id, pid)
      load()
    } catch (e: any) {
      setAddError(e.message)
    }
  }

  async function startTournament() {
    setStarting(true)
    try {
      await api.startTournament(id)
      load()
    } catch (e: any) {
      setAddError(e.message)
    } finally {
      setStarting(false)
    }
  }

  if (loading) return <div className="empty-state">Loading…</div>
  if (error) return <div className="error-msg">{error}</div>
  if (!tournament) return null

  const { format, status, players } = tournament
  const isDraft = status === "draft"
  const isElim = format === "single_elimination" || format === "double_elimination"
  const isRR = format === "round_robin" || format === "double_round_robin"
  const isSwiss = format === "swiss"

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="card-meta" style={{ marginBottom: "0.25rem" }}>{FORMAT_LABELS[format]}</div>
          <h1 className="page-title">{tournament.name}</h1>
        </div>
      </div>

      {status !== "draft" && <SummaryStrip tournament={tournament} />}

      {isDraft && (
        <div style={{ display: "grid", gap: "1.5rem", gridTemplateColumns: "1fr", maxWidth: 560 }}>
          <div>
            <div className="section-title">Players ({players.length})</div>
            <form onSubmit={addPlayer}>
              {addError && <div className="error-msg">{addError}</div>}
              <div className="input-row">
                <input
                  className="input"
                  placeholder="Player name"
                  value={addName}
                  onChange={(e) => setAddName(e.target.value)}
                />
                <button className="btn btn-primary" type="submit" disabled={!addName.trim()}>Add</button>
              </div>
            </form>
            <div className="player-list">
              {players.length === 0 && <div style={{ color: "var(--muted)", fontSize: "0.875rem", padding: "0.5rem 0" }}>No players yet</div>}
              {players.map((p, i) => (
                <div key={p.id} className="player-row">
                  <span className="player-seed">{i + 1}</span>
                  <span className="player-row-name">{p.name}</span>
                  <button className="btn btn-danger" onClick={() => removePlayer(p.id)}>×</button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <button
              className="btn btn-accent"
              onClick={startTournament}
              disabled={players.length < 2 || starting}
              style={{ width: "100%" }}
            >
              {starting ? "Starting…" : `Start Tournament (${players.length} players)`}
            </button>
            {players.length < 2 && <div style={{ fontSize: "0.8rem", color: "var(--muted)", marginTop: "0.5rem" }}>Need at least 2 players</div>}
          </div>
        </div>
      )}

      {status !== "draft" && (
        <div>
          <div className="section-title" style={{ marginBottom: "1.25rem" }}>Bracket</div>
          {isElim && <EliminationBracket tournament={tournament} onUpdate={load} />}
          {isRR && <RoundRobinView tournament={tournament} onUpdate={load} />}
          {isSwiss && <SwissView tournament={tournament} onUpdate={load} />}

          <div className="standings" style={{ marginTop: "2rem" }}>
            <div className="section-title">Standings</div>
            <div className="standings-table">
              <table>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left" }}>#</th>
                    <th style={{ textAlign: "left" }}>Player</th>
                    <th>Pts</th><th>W</th><th>D</th><th>L</th>
                    {isElim && <th>Status</th>}
                  </tr>
                </thead>
                <tbody>
                  {[...players]
                    .sort((a, b) => b.points - a.points || b.wins - a.wins || a.losses - b.losses)
                    .map((p, i) => (
                      <tr key={p.id} className={p.eliminated ? "eliminated" : ""}>
                        <td className="s-name">{i + 1}</td>
                        <td className="s-name">{p.name}</td>
                        <td className="s-pts">{p.points}</td>
                        <td>{p.wins}</td><td>{p.draws}</td><td>{p.losses}</td>
                        {isElim && <td>{p.eliminated ? "Eliminated" : "Active"}</td>}
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
