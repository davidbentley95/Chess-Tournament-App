import { useState } from "react"
import type { Tournament, Match } from "../types"
import ResultModal from "./ResultModal"

interface Props {
  tournament: Tournament
  onUpdate: () => void
}

export default function RoundRobinView({ tournament, onUpdate }: Props) {
  const [selected, setSelected] = useState<Match | null>(null)
  const { players, matches } = tournament
  const sorted = [...players].sort((a, b) => b.points - a.points || b.wins - a.wins)

  function getMatch(p1Id: number, p2Id: number) {
    return matches.find(
      (m) => (m.player1_id === p1Id && m.player2_id === p2Id) || (m.player1_id === p2Id && m.player2_id === p1Id)
    )
  }

  function cell(m: Match | undefined, rowId: number) {
    if (!m) return "—"
    if (m.result === "pending") return "·"
    if (m.result === "draw") return "½"
    return m.winner_id === rowId ? "1" : "0"
  }

  return (
    <div>
      <div className="rr-table-wrap">
        <table className="rr-table">
          <thead>
            <tr>
              <th>#</th>
              <th style={{ textAlign: "left" }}>Player</th>
              {sorted.map((_, i) => <th key={i}>{i + 1}</th>)}
              <th>Pts</th><th>W</th><th>D</th><th>L</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((p, ri) => (
              <tr key={p.id}>
                <td>{ri + 1}</td>
                <td className="rr-name">{p.name}</td>
                {sorted.map((opp, ci) => {
                  if (ri === ci) return <td key={ci} className="rr-cell-self">×</td>
                  const m = getMatch(p.id, opp.id)
                  const isPending = m?.result === "pending"
                  return (
                    <td
                      key={ci}
                      className={isPending ? "rr-cell-clickable" : ""}
                      onClick={() => isPending && m && setSelected(m)}
                    >
                      {cell(m, p.id)}
                    </td>
                  )
                })}
                <td className="rr-pts">{p.points}</td>
                <td>{p.wins}</td><td>{p.draws}</td><td>{p.losses}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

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
