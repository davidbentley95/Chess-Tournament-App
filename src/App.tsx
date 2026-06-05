import { useState, useEffect } from "react"
import "./index.css"
import type { Tournament, TournamentFormat } from "./types"
import { FORMAT_LABELS } from "./types"
import { api } from "./api"
import TournamentDetail from "./components/TournamentDetail"

const FORMAT_DESCS: Record<TournamentFormat, string> = {
  single_elimination: "Lose once, you're out",
  double_elimination: "Two losses to be eliminated",
  round_robin: "Everyone plays everyone once",
  double_round_robin: "Everyone plays everyone twice",
  swiss: "Paired by score each round",
}

export default function App() {
  const [view, setView] = useState<"list" | "create" | "detail">("list")
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [tournaments, setTournaments] = useState<Tournament[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [newName, setNewName] = useState("")
  const [newFormat, setNewFormat] = useState<TournamentFormat>("single_elimination")
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState("")

  async function loadList() {
    try {
      const list = await api.getTournaments()
      setTournaments(list)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (view === "list") loadList() }, [view])

  async function createTournament(e: React.FormEvent) {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return
    setCreating(true)
    setCreateError("")
    try {
      const { id } = await api.createTournament(name, newFormat)
      setNewName("")
      setNewFormat("single_elimination")
      setSelectedId(id)
      setView("detail")
    } catch (e: any) {
      setCreateError(e.message)
      setCreating(false)
    }
  }

  async function deleteTournament(e: React.MouseEvent, id: number) {
    e.stopPropagation()
    if (!confirm("Delete this tournament?")) return
    try {
      await api.deleteTournament(id)
      loadList()
    } catch (e: any) {
      setError(e.message)
    }
  }

  function statusBadge(s: string) {
    if (s === "active") return "badge badge-active"
    if (s === "completed") return "badge badge-completed"
    return "badge badge-draft"
  }

  if (view === "detail" && selectedId) {
    return (
      <div>
        <nav className="nav">
          <span className="nav-logo">Chess Tournament</span>
          <button className="nav-back" onClick={() => setView("list")}>← All Tournaments</button>
        </nav>
        <div className="app">
          <TournamentDetail id={selectedId} onBack={() => setView("list")} />
        </div>
      </div>
    )
  }

  return (
    <div>
      <nav className="nav">
        <span className="nav-logo">Chess Tournament</span>
        {view === "create" && (
          <button className="nav-back" onClick={() => setView("list")}>← Back</button>
        )}
      </nav>

      <div className="app">
        {view === "list" && (
          <div>
            <div className="page-header">
              <h1 className="page-title">Tournaments</h1>
              <button className="btn btn-primary" onClick={() => setView("create")}>+ New Tournament</button>
            </div>

            {error && <div className="error-msg">{error}</div>}
            {loading && <div className="empty-state">Loading…</div>}

            {!loading && tournaments.length === 0 && (
              <div className="empty-state">
                <div style={{ fontSize: "2rem", marginBottom: "0.75rem" }}>♟</div>
                <div style={{ fontWeight: 600, marginBottom: "0.375rem" }}>No tournaments yet</div>
                <div style={{ fontSize: "0.875rem" }}>Create one to get started</div>
              </div>
            )}

            <div className="card-grid">
              {tournaments.map((t) => (
                <div key={t.id} className="card" onClick={() => { setSelectedId(t.id); setView("detail") }}>
                  <div className="card-top">
                    <span className={statusBadge(t.status)}>
                      {t.status === "active" ? "In Progress" : t.status === "completed" ? "Completed" : "Draft"}
                    </span>
                    <button
                      className="btn btn-danger"
                      style={{ padding: "0.15rem 0.5rem", fontSize: "0.75rem" }}
                      onClick={(e) => deleteTournament(e, t.id)}
                    >
                      ×
                    </button>
                  </div>
                  <div className="card-title">{t.name}</div>
                  <div className="card-meta">{FORMAT_LABELS[t.format as TournamentFormat]} · {t.player_count ?? 0} players</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {view === "create" && (
          <div style={{ maxWidth: 560 }}>
            <div className="page-header">
              <h1 className="page-title">New Tournament</h1>
            </div>

            <form onSubmit={createTournament}>
              {createError && <div className="error-msg">{createError}</div>}

              <div className="form-row">
                <label className="label">Tournament name</label>
                <input
                  className="input"
                  placeholder="e.g. Club Championship 2026"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  autoFocus
                />
              </div>

              <div className="form-row">
                <label className="label">Format</label>
                <div className="format-grid">
                  {(Object.keys(FORMAT_LABELS) as TournamentFormat[]).map((f) => (
                    <div
                      key={f}
                      className={`format-option ${newFormat === f ? "selected" : ""}`}
                      onClick={() => setNewFormat(f)}
                    >
                      <div className="format-name">{FORMAT_LABELS[f]}</div>
                      <div className="format-desc">{FORMAT_DESCS[f]}</div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                className="btn btn-primary"
                type="submit"
                disabled={!newName.trim() || creating}
                style={{ width: "100%", marginTop: "0.5rem" }}
              >
                {creating ? "Creating…" : "Create & Add Players →"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
