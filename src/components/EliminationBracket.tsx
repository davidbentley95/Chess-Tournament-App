import { useState } from "react"
import type { Tournament, Match } from "../types"
import ResultModal from "./ResultModal"

interface Props {
  tournament: Tournament
  onUpdate: () => void
}

export default function EliminationBracket({ tournament, onUpdate }: Props) {
  const [selected, setSelected] = useState<Match | null>(null)
  const { matches, players } = tournament

  const rounds = [...new Set(matches.filter((m) => m.round < 1000).map((m) => m.round))].sort((a, b) => a - b)
  const totalRounds = rounds.length
  const firstRoundCount = rounds.length ? matches.filter((m) => m.round === rounds[0]).length : 0
  const SLOT = 108
  const colHeight = firstRoundCount * SLOT

  function label(r: number) {
    const fromEnd = totalRounds - r
    if (fromEnd === 0) return "Final"
    if (fromEnd === 1) return "Semifinals"
    if (fromEnd === 2) return "Quarterfinals"
    return `Round ${r}`
  }

  function playerName(id: number | null) {
    if (!id) return null
    return players.find((p) => p.id === id)?.name ?? "Unknown"
  }

  return (
    <div>
      <div className="bracket-wrapper">
        <div className="bracket">
          {rounds.map((r) => {
            const roundMatches = matches.filter((m) => m.round === r).sort((a, b) => a.position - b.position)
            return (
              <div key={r} className="bracket-round">
                <div className="bracket-round-label">{label(r)}</div>
                <div className="bracket-round-matches" style={{ height: colHeight || undefined }}>
                {roundMatches.map((m) => {
                  const done = m.result !== "pending"
                  const p1Name = playerName(m.player1_id)
                  const p2Name = playerName(m.player2_id)
                  return (
                    <div key={m.id} className="match-slot">
                      <div className="match-card">
                        {[
                          { id: m.player1_id, name: p1Name },
                          { id: m.player2_id, name: p2Name },
                        ].map(({ id, name }, i) => {
                          const isWinner = done && m.winner_id === id
                          const isLoser = done && m.winner_id !== id && m.result !== "draw" && m.result !== "bye" && id !== null
                          const isEmpty = !id
                          return (
                            <div key={i} className={`match-player ${isWinner ? "winner" : ""} ${isLoser ? "loser" : ""} ${isEmpty ? "empty" : ""}`}>
                              <span className="match-player-name">{name ?? "TBD"}</span>
                              {isWinner && <span className="match-result-tag tag-win">W</span>}
                              {m.result === "draw" && id && <span className="match-result-tag tag-draw">D</span>}
                              {m.result === "bye" && i === 0 && <span className="match-result-tag tag-bye">BYE</span>}
                            </div>
                          )
                        })}
                        {m.result === "pending" && m.player1_id && m.player2_id && (
                          <button className="match-enter-btn" onClick={() => setSelected(m)}>Enter result</button>
                        )}
                        {m.result === "draw" && m.player1_id && m.player2_id && (
                          <button className="match-enter-btn match-resolve-btn" onClick={() => setSelected(m)}>Resolve draw →</button>
                        )}
                      </div>
                    </div>
                  )
                })}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {selected && (
        <ResultModal
          match={selected}
          players={players}
          allowDraw={false}
          onClose={() => setSelected(null)}
          onSaved={() => { setSelected(null); onUpdate() }}
        />
      )}
    </div>
  )
}
