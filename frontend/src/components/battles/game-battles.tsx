import { MyBattles } from "@/components/battles/battle-browser"
import { EmptyCard } from "@/components/empty-card"
import { ImportGuide } from "@/components/import/import-guide"
import { PageMain } from "@/components/page-main"
import type { findCategory, findGame } from "@/lib/games"

/** The battles of one game, or of one category in it. */
export function GameBattles({
  game,
  category,
}: {
  game: NonNullable<ReturnType<typeof findGame>>
  category?: ReturnType<typeof findCategory>
}) {
  return (
    <PageMain title={battlesTitle(game, category)}>
      {game.slug === "splatoon-3" ? (
        <>
          <ImportGuide variant="outline" className="w-fit" />
          {/* Filters start over on each page: not every one has every mode. */}
          <MyBattles key={category?.slug} category={category} />
        </>
      ) : (
        <EmptyCard
          title="Only Splatoon 3 for now"
          description={`Inklog can’t store ${game.name} battles yet.`}
        />
      )}
    </PageMain>
  )
}

/** The page's frame, shown for the moment before its battles are known. */
export function BattlesLoading() {
  return <PageMain title="Battles">{null}</PageMain>
}

export function battlesTitle(
  game: { name: string },
  category?: { name: string }
) {
  if (!category) return `${game.name} battles`
  // "X Battles", not "X Battle battles".
  return category.name.endsWith("Battle")
    ? `${game.name} ${category.name}s`
    : `${game.name} ${category.name} battles`
}
