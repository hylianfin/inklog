import { Badge } from "@/components/ui/badge"
import type { Battle } from "@/lib/api"

export function ResultBadge({
  win,
  labels = ["Win", "Loss"],
}: {
  win: boolean
  labels?: [won: string, lost: string]
}) {
  return (
    <Badge variant={win ? "win" : "loss"} size="result">
      {win ? labels[0] : labels[1]}
    </Badge>
  )
}

/** A battle can also end in a draw, or have no result at all. */
export function BattleResultBadge({ result }: { result: Battle["result"] }) {
  if (result === "win") return <ResultBadge win />
  if (result === "lose" || result === "exempted_lose") {
    return <ResultBadge win={false} />
  }
  return (
    <Badge variant="secondary" size="result">
      {result === "draw" ? "Draw" : "–"}
    </Badge>
  )
}
