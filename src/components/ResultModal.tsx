import { useState } from "react"
import type { Match, Player } from "../types"
import { api } from "../api"

interface Props {
  match: Match
  players: Player[]
  allowDraw?: boolean
  onClose: () => void
  onSaved: () => void
}

export default function ResultModal({ match, players, allowDraw = true, onClose, onSaved }: Props) {
  const [result, setResult] = useState<"player1" | "player2" | "draw" | "">("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const p1 = players.find((p) => p.id === match.player1_id)
  const p2 = players.find((p) => p.id === match.player2_id)

  async function save() {
    if (!result) return
    setLoading(true)
    try {
      await api.enterResult(match.id, result)
      onSaved()
    } catch (e: any) {
      setError(e.message)
      setLoading(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>Enter Result</h3>
        <div className="modal-players">
          <span className="modal-player">{p1?.name ?? "TBD"}</span>
          <span style={{ color: "var(--muted)", fontSize: "0.875rem" }}>vs</span>
          <span className="modal-player" style={{ textAlign: "right" }}>{p2?.name ?? "TBD"}</span>
        </div>

        <div className="modal-options">
          {[
            { value: "player1", label: `${p1?.name ?? "Player 1"} wins` },
            { value: "player2", label: `${p2?.name ?? "Player 2"} wins` },
            ...(allowDraw ? [{ value: "draw", label: "Draw" }] : []),
          ].map((opt) => (
            <label key={opt.value} className={`modal-option ${result === opt.value ? "selected" : ""}`}>
              <input type="radio" name="result" value={opt.value} checked={result === opt.value} onChange={() => setResult(opt.value as any)} />
              {opt.label}
            </label>
          ))}
        </div>

        {error && <div className="error-msg">{error}</div>}

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={!result || loading}>
            {loading ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  )
}
