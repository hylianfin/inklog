import { Card, CardContent, CardTitle } from "@/components/ui/card"
import type { FullBattle } from "@/lib/api"
import { battleSeconds } from "@/lib/battle-teams"
import { moodNames, record } from "@/lib/battles"

const partyNames = ["Solo", "Duo", "Trio", "Full team"]

/** The rest of what was saved about a battle. Only shows what it has. */
export function BattleFacts({
  battle,
  className,
}: {
  battle: FullBattle
  className?: string
}) {
  const { details, medals, tags, note, privateNote, linkUrl } = battle
  const facts = [
    { label: "Length", value: length(battle) },
    { label: "Rank", value: rank(battle) },
    { label: "Rank points", value: rankPoints(battle) },
    {
      label: "Series so far",
      value:
        details.challengeWin !== undefined &&
        details.challengeLose !== undefined &&
        record({ wins: details.challengeWin, losses: details.challengeLose }),
    },
    { label: "X Power", value: change(battle.xPowerBefore, battle.xPowerAfter) },
    {
      label: "Anarchy Power",
      value: change(details.bankaraPowerBefore, details.bankaraPowerAfter),
    },
    { label: "League Power", value: change(null, details.leaguePower) },
    {
      label: "Estimated Ranked Power",
      value: change(null, details.rankedPower),
    },
    { label: "Splatfest Power", value: change(null, details.festPower) },
    { label: "Challenge Power", value: change(null, details.eventPower) },
    {
      label: "Queued as",
      value: battle.partySize && partyNames[battle.partySize - 1],
    },
    { label: "Mood", value: battle.mood && moodNames[battle.mood - 1] },
    { label: "Replay code", value: battle.replayCode },
    { label: "Tags", value: tags.join(", ") },
  ].filter((fact) => fact.value)

  const isEmpty =
    facts.length + medals.length === 0 && !note && !privateNote && !linkUrl
  if (isEmpty) return null

  return (
    <Card className={className}>
      <CardContent>
        <CardTitle>Battle information</CardTitle>
        {facts.length > 0 && (
          <dl className="mt-3">
            {facts.map(({ label, value }) => (
              <div
                key={label}
                className="flex justify-between gap-4 border-b py-2 last:border-b-0"
              >
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-right font-bold wrap-anywhere">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {medals.length > 0 && (
          <>
            <h3 className="mt-3 text-muted-foreground">Medals</h3>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {medals.map((medal, index) => (
                <li
                  key={index}
                  className="rounded-md bg-accent px-2.5 py-1 text-sm font-semibold text-accent-foreground"
                >
                  {medal}
                </li>
              ))}
            </ul>
          </>
        )}
        <Note title="Note">{note}</Note>
        <Note title="Private note, only for you">{privateNote}</Note>
        {linkUrl && (
          <a
            href={linkUrl}
            rel="nofollow ugc noopener"
            className="mt-4 block w-fit font-semibold wrap-anywhere text-primary underline-offset-4 hover:underline"
          >
            {linkUrl}
          </a>
        )}
      </CardContent>
    </Card>
  )
}

function Note({ title, children }: { title: string; children?: string | null }) {
  if (!children) return null
  return (
    <>
      <h3 className="mt-4 text-muted-foreground">{title}</h3>
      <p className="max-w-160 wrap-anywhere whitespace-pre-line">{children}</p>
    </>
  )
}

/** "4 min 51 s" */
function length(battle: FullBattle) {
  const seconds = battleSeconds(battle)
  if (!seconds) return null
  const rest = seconds % 60
  return [seconds >= 60 && `${Math.floor(seconds / 60)} min`, rest && `${rest} s`]
    .filter(Boolean)
    .join(" ")
}

/** "s+" and 12 make "S+12". */
const rankName = (rank?: string | null, sPlus?: number) =>
  rank ? `${rank.toUpperCase()}${sPlus ?? ""}` : null

function rank({ details, rankAfter }: FullBattle) {
  const before = rankName(details.rankBefore, details.rankBeforeSPlus)
  const after = rankName(rankAfter, details.rankAfterSPlus)
  return before && after && before !== after
    ? `${before} to ${after}`
    : (after ?? before)
}

function rankPoints({ details }: FullBattle) {
  // Ranking up starts the count over, so then the difference says nothing.
  if (!details.rankExpChange || details.rankUpBattle) return null
  const points = Math.abs(details.rankExpChange).toLocaleString("en-US")
  return `${details.rankExpChange > 0 ? "+" : "−"}${points}`
}

function change(before?: number | null, after?: number | null) {
  const [from, to] = [before, after].map((power) => power?.toFixed(1))
  return from && to && from !== to ? `${from} to ${to}` : (to ?? from)
}
