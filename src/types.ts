export type TournamentFormat = "single_elimination" | "double_elimination" | "round_robin" | "double_round_robin" | "swiss"
export type TournamentStatus = "draft" | "active" | "completed"
export type MatchResult = "pending" | "player1" | "player2" | "draw" | "bye"

export interface Player {
  id: number
  tournament_id: number
  name: string
  wins: number
  losses: number
  draws: number
  points: number
  eliminated: number // 0 or 1
  seed: number | null
}

export interface Match {
  id: number
  tournament_id: number
  round: number
  position: number
  player1_id: number | null
  player2_id: number | null
  winner_id: number | null
  result: MatchResult
  next_match_id: number | null
  is_losers_round: number
}

export interface Tournament {
  id: number
  name: string
  format: TournamentFormat
  status: TournamentStatus
  created_at: string
  player_count?: number
  players: Player[]
  matches: Match[]
}

export const FORMAT_LABELS: Record<TournamentFormat, string> = {
  single_elimination: "Single Elimination",
  double_elimination: "Double Elimination",
  round_robin: "Round Robin",
  double_round_robin: "Double Round Robin",
  swiss: "Swiss System",
}
