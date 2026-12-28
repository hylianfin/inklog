"use client"

import Link from "next/link"

import { PlayerAvatar } from "@/components/player-avatar"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { useApi } from "@/hooks/use-api"
import type { ListedPlayer } from "@/lib/api"
import { rankWeapons, type WeaponMeta } from "@/lib/meta"

const SHOWN = 5

export function TopWeapons() {
  const { data } = useApi<WeaponMeta[]>("v1/meta/weapons?days=30")
  const weapons = rankWeapons(data ?? [], "winRate").slice(0, SHOWN)
  if (weapons.length === 0) return null

  return (
    <SideCard title="Winning weapons" more={{ label: "See the meta", href: "/meta" }}>
      {weapons.map((weapon) => (
        <li
          key={weapon.key}
          className="flex items-center justify-between gap-4 border-t py-2.5"
        >
          <span className="font-semibold">{weapon.name}</span>
          <span className="font-bold tabular-nums">
            {weapon.winRate.toFixed(1)}%
          </span>
        </li>
      ))}
    </SideCard>
  )
}

export function ActivePlayers() {
  const { data } = useApi<ListedPlayer[]>("v1/players")
  const players = (data ?? [])
    .filter((player) => player.battles > 0)
    .slice(0, SHOWN)
  if (players.length === 0) return null

  return (
    <SideCard
      title="Most battles logged"
      more={{ label: "Find players", href: "/players" }}
    >
      {players.map((player) => (
        <li
          key={player.handle}
          className="flex items-center gap-3 border-t py-2.5"
        >
          <PlayerAvatar
            name={player.displayName}
            src={player.avatarUrl ?? undefined}
            className="size-9 rounded-md [&>*]:text-base"
          />
          <Link
            href={`/players/${player.handle}`}
            className="min-w-0 flex-1 truncate font-semibold underline-offset-4 hover:underline"
          >
            {player.displayName}
          </Link>
          <span className="font-bold tabular-nums">
            {player.battles.toLocaleString("en-US")}
          </span>
        </li>
      ))}
    </SideCard>
  )
}

function SideCard({
  title,
  more,
  children,
}: {
  title: string
  more: { label: string; href: string }
  children: React.ReactNode
}) {
  return (
    <Card className="pb-4 [--card-spacing:--spacing(4)] md:pb-4 md:[--card-spacing:--spacing(6)]">
      <CardContent>
        <CardTitle className="mb-3">{title}</CardTitle>
        <ul>{children}</ul>
        <Link
          href={more.href}
          className="block border-t pt-3.5 font-bold text-primary"
        >
          {more.label}
        </Link>
      </CardContent>
    </Card>
  )
}
