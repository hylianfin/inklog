"use client"

import * as React from "react"
import useSWR from "swr"

import { EmptyCard } from "@/components/empty-card"
import { ALL, FilterSelect, FilterTabs } from "@/components/filters"
import { FailedCard, Loading } from "@/components/page-states"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { get } from "@/hooks/use-api"
import {
  CURRENT_GAME,
  gameOptions,
  type GameSlug,
  modesOf,
} from "@/lib/games"
import { rankWeapons, type WeaponMeta } from "@/lib/meta"

const orders = [
  { value: "winRate", label: "Most wins" },
  { value: "usage", label: "Most used" },
]

export function WeaponRanking() {
  const [game, setGame] = React.useState<GameSlug>(CURRENT_GAME)
  const [order, setOrder] = React.useState("winRate")
  const [mode, setMode] = React.useState(ALL)

  const query = new URLSearchParams({ game, days: "30" })
  if (mode !== ALL) query.set("rule", mode)
  const { data, error, mutate } = useSWR<WeaponMeta[]>(
    `v1/meta/weapons?${query}`,
    get<WeaponMeta[]>,
    // The table stays while the next one loads.
    { keepPreviousData: true }
  )

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          label="Game"
          options={gameOptions}
          value={game}
          onChange={(next) => {
            setGame(next as GameSlug)
            // Not every game has every mode.
            setMode(ALL)
          }}
        />
        <FilterTabs
          label="Order"
          options={orders}
          value={order}
          onChange={setOrder}
        />
        <FilterSelect
          label="Mode"
          allLabel="All modes"
          options={modesOf(game)}
          value={mode}
          onChange={setMode}
          className="w-37.5"
        />
      </div>

      {data && data.length > 0 ? (
        <Ranking
          weapons={rankWeapons(data, order === "usage" ? "usage" : "winRate")}
        />
      ) : data ? (
        <EmptyCard
          title="Not enough battles yet"
          description="This fills up as players log battles with the full scoreboard, by importing them or with an uploader app."
        />
      ) : error ? (
        <FailedCard error={error} onRetry={() => mutate()} />
      ) : (
        <Loading />
      )}
    </>
  )
}

function Ranking({ weapons }: { weapons: WeaponMeta[] }) {
  const mostUsed = Math.max(...weapons.map((weapon) => weapon.usage))

  return (
    <Card className="py-2 [--card-spacing:--spacing(4)] md:py-3">
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-9">
                <span className="sr-only">Rank</span>
              </TableHead>
              <TableHead>Weapon</TableHead>
              <TableHead className="hidden md:table-cell">Type</TableHead>
              <TableHead className="hidden text-right md:table-cell">
                Battles
              </TableHead>
              <TableHead className="text-right">Win %</TableHead>
              <TableHead className="text-right md:w-72 md:pl-10 md:text-left">
                Used
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {weapons.map((weapon, index) => (
              <TableRow key={weapon.key}>
                <TableCell className="text-muted-foreground">
                  {index + 1}
                </TableCell>
                <TableCell className="font-bold whitespace-normal">
                  {weapon.name}
                </TableCell>
                <TableCell className="hidden text-muted-foreground md:table-cell">
                  {weapon.type}
                </TableCell>
                <TableCell className="hidden text-right md:table-cell">
                  {weapon.uses.toLocaleString("en-US")}
                </TableCell>
                <TableCell className="text-right">
                  <span
                    className={`inline-block w-17 rounded-md py-1 text-center font-bold ${
                      weapon.winRate >= 50
                        ? "bg-win text-win-foreground"
                        : "bg-loss text-loss-foreground"
                    }`}
                  >
                    {weapon.winRate.toFixed(1)}%
                  </span>
                </TableCell>
                <TableCell className="text-right md:pl-10">
                  <div className="flex items-center justify-end gap-3">
                    <Progress
                      aria-label={`${weapon.name} usage`}
                      value={weapon.usage}
                      max={mostUsed}
                      className="hidden flex-1 md:flex"
                    />
                    <span className="w-12 text-right">
                      {weapon.usage.toFixed(1)}%
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}
