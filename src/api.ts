const BASE = "/api"

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as any).error ?? `HTTP ${res.status}`)
  }
  return res.json()
}

export const api = {
  getTournaments: () => req<any[]>("GET", "/tournaments"),
  createTournament: (name: string, format: string) => req<{ id: number }>("POST", "/tournaments", { name, format }),
  getTournament: (id: number) => req<any>("GET", `/tournaments/${id}`),
  deleteTournament: (id: number) => req<any>("DELETE", `/tournaments/${id}`),
  addPlayer: (tid: number, name: string) => req<any>("POST", `/tournaments/${tid}/players`, { name }),
  removePlayer: (tid: number, pid: number) => req<any>("DELETE", `/tournaments/${tid}/players/${pid}`),
  startTournament: (tid: number, seeds?: number[]) => req<any>("POST", `/tournaments/${tid}/start`, { seeds }),
  enterResult: (matchId: number, result: "player1" | "player2" | "draw") => req<any>("PUT", `/matches/${matchId}`, { result }),
}
