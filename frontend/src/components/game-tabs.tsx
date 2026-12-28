import { FilterTabs } from "@/components/filters"
import type { Profile } from "@/lib/api"
import { gameOptions, type GameSlug } from "@/lib/games"

/** Switches between the games someone has battles of. Nothing with only one. */
export function GameTabs({
  battlesByGame,
  value,
  onChange,
}: Pick<Profile, "battlesByGame"> & {
  value: GameSlug
  onChange: (game: GameSlug) => void
}) {
  const options = gameOptions.filter((game) => battlesByGame[game.value])
  if (options.length < 2) return null
  return (
    <FilterTabs
      label="Game"
      options={options}
      value={value}
      onChange={(next) => onChange(next as GameSlug)}
    />
  )
}
