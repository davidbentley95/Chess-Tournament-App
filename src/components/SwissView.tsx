import { useState } from "react"
import type { Tournament, Match } from "../types"
import ResultModal from "./ResultModal"

interface Props {
  tournament: Tournament
  onUpdate: () => void
}

export default function SwissView({ tournament, onUpdate }: Props) {
  const [selected, setSelected] = useState<Match | null>(null)
  const [open, setOpen] = useState<Set<number>>(() => {
    const rounds = [...new Set(tournament.matches.map((m) => m.round))]
    return new Set([Math.max(...rounds)])
  })

  const { players, matches } = tournament
  const rounds = [...new Set(matches.map((m) => m.round))].sort((a, b) => a - b)

  function playerName(id: number | null) {
    return id ? players.find((p) => p.id === id)?.name ?? "?" : "BYE"
  }

  function toggle(r: number) {
    setOpen((s) => { const n = new Set(s); n.has(r) ? n.delete(r) : n.add(r); return n })
  }

  return (
    <div>
      {rounds.map((r) => {
        const rMatches = matches.filter((m) => m.round === r).sort((a, b) => a.position - b.position)
        const pending = rMatches.filter((m) => m.result === "pending").length
        const isOpen = open.has(r)
        return (
          <div key={r} className="swiss-round">
            <button className="swiss-round-header" onClick={() => toggle(r)}>
              <span>Round {r}</span>
              <span style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                {pending > 0
                  ? <span className="badge badge-active">{pending} pending</span>
                  : <span className="badge badge-completed">Done</span>
                }
                <span style={{ fontSize: "0.65rem", color: "var(--muted)" }}>{isOpen ? "▲" : "▼"}</span>
              </span>
            </button>
            {isOpen && rMatches.map((m) => {
              const done = m.result !== "pending"
              const p1w = done && m.winner_id === m.player1_id
              const p2w = done && m.winner_id === m.player2_id
              return (
                <div key={m.id} className="swiss-pairing">
                  <span className={`swiss-p1 ${p1w ? "swiss-winner" : ""}`}>{playerName(m.player1_id)}</span>
                  <span className="swiss-vs">
                    {done
                      ? <span className="swiss-score">{m.result === "draw" ? "½–½" : p1w ? "1–0" : "0–1"}</span>
                      : "vs"
                    }
                  </span>
                  <span className={`swiss-p2 ${p2w ? "swiss-winner" : ""}`}>{playerName(m.player2_id)}</span>
                  {!done && m.player1_id && m.player2_id && (
                    <button className="btn btn-primary btn-sm" onClick={() => setSelected(m)}>Result</button>
                  )}
                </div>
              )
            })}
          </div>
        )
      })}

      {selected && (
        <ResultModal
          match={selected}
          players={players}
          onClose={() => setSelected(null)}
          onSaved={() => { setSelected(null); onUpdate() }}
        />
      )}
    </div>
  )
}
