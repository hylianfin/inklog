import Link from "next/link"

import { BattleCard, BattleGrid } from "@/components/battles/battle-card"
import type { Battle, Totals } from "@/lib/api"
import { battleHref, record } from "@/lib/battles"
import { timeAgo } from "@/lib/dates"
import { battlesHref, type GameSlug } from "@/lib/games"

/** The most that fit in a row. */
export const SHOWN = 5

/** The latest battles, as a row of cards. */
export function RecentBattles({
  game,
  battles,
  today,
  isMe,
}: {
  game: GameSlug
  battles: Battle[]
  today: Totals
  /** Only your own page links to all of them. */
  isMe: boolean
}) {
  return (
    <section aria-labelledby="latest-battles" className="mt-2">
      <SectionTitle
        id="latest-battles"
        title="Latest battles"
        about={today.battles > 0 ? `Today: ${record(today)}` : undefined}
        href={isMe ? battlesHref(game) : undefined}
      />
      <BattleGrid isRow>
        {battles.map((battle) => (
          <BattleCard
            key={battle.id}
            battle={battle}
            href={battleHref(battle)}
            time={timeAgo(battle.playedAt)}
          />
        ))}
      </BattleGrid>
    </section>
  )
}

/** The title of a row of cards, with a link to the rest. */
export function SectionTitle({
  id,
  title,
  about,
  href,
}: {
  id: string
  title: string
  about?: string
  href?: string
}) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
      <h2 id={id} className="text-xl font-bold tracking-[-0.01em]">
        {title}
      </h2>
      {about && <p className="text-muted-foreground">{about}</p>}
      {href && (
        <Link
          href={href}
          className="ml-auto font-bold text-primary underline-offset-4 hover:underline"
        >
          See all<span className="sr-only">: {title}</span>
        </Link>
      )}
    </div>
  )
}
