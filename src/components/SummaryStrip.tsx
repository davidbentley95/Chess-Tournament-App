import type { Tournament, Player } from "../types"

interface Props { tournament: Tournament }

export default function SummaryStrip({ tournament }: Props) {
  const { players, matches, format, status } = tournament

  const sorted = [...players].sort((a, b) => b.points - a.points || b.wins - a.wins)
  const leader = sorted[0]

  const totalRounds = (() => {
    const n = players.length
    if (format === "single_elimination") return Math.ceil(Math.log2(n))
    if (format === "double_elimination") return Math.ceil(Math.log2(n)) * 2 + 1
    if (format === "round_robin") return n % 2 === 0 ? n - 1 : n
    if (format === "double_round_robin") return (n % 2 === 0 ? n - 1 : n) * 2
    if (format === "swiss") return Math.ceil(Math.log2(n))
    return 1
  })()

  const rounds = matches.length ? Math.max(...matches.map((m) => m.round)) : 0
  const pendingInCurrent = matches.filter((m) => m.round === rounds && m.result === "pending").length
  const completedRounds = pendingInCurrent === 0 ? rounds : rounds - 1
  const remaining = Math.max(0, totalRounds - completedRounds)

  const active = players.filter((p) => !p.eliminated).length
  const statusLabel = status === "draft" ? "Draft" : status === "active" ? "In Progress" : "Completed"
  const statusBadge = `badge badge-${status === "active" ? "active" : status === "completed" ? "completed" : "draft"}`

  return (
    <div className="summary-strip">
      <div className="summary-card">
        <div className="summary-label">Leader</div>
        <div className="summary-value" style={{ fontSize: leader?.name && leader.name.length > 12 ? "1rem" : "1.25rem" }}>
          {leader?.name ?? "—"}
        </div>
        {leader && <div className="summary-sub">{leader.points} pts · {leader.wins}W {leader.draws}D {leader.losses}L</div>}
      </div>

      <div className="summary-card">
        <div className="summary-label">Rounds</div>
        <div className="summary-value">{completedRounds} / {totalRounds}</div>
        <div className="summary-sub">{remaining} remaining</div>
      </div>

      <div className="summary-card">
        <div className="summary-label">Players</div>
        <div className="summary-value">{active} / {players.length}</div>
        <div className="summary-sub">active</div>
      </div>

      <div className="summary-card">
        <div className="summary-label">Status</div>
        <div className="summary-value" style={{ fontSize: "1rem", marginTop: "0.25rem" }}>
          <span className={statusBadge}>{statusLabel}</span>
        </div>
      </div>
    </div>
  )
}
