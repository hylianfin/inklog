"use client"

import Link from "next/link"

import { BattleAccounts } from "@/components/battle/battle-accounts"
import { BattleFacts } from "@/components/battle/battle-facts"
import { BattleHeader } from "@/components/battle/battle-header"
import { BattleTeams } from "@/components/battle/battle-teams"
import { EditBattle } from "@/components/battle/edit-battle"
import { OwnGear } from "@/components/battle/own-gear"
import { EmptyCard } from "@/components/empty-card"
import { FailedCard, Loading } from "@/components/page-states"
import { PlayerStats } from "@/components/battle/player-stats"
import { ReportLink } from "@/components/report/report-link"
import { buttonVariants } from "@/components/ui/button"
import { useApi } from "@/hooks/use-api"
import { ApiError, type FullBattle } from "@/lib/api"
import { teamsOf } from "@/lib/battle-teams"
import { battleHref } from "@/lib/battles"

/** Everything Inklog knows about one battle. */
export function BattleView({ id }: { id: string }) {
  const { data: battle, error, mutate } = useApi<FullBattle>(
    `v1/battles/${encodeURIComponent(id)}`
  )

  if (error instanceof ApiError && [400, 404].includes(error.status)) {
    return (
      <EmptyCard
        title="No such battle"
        description="It may have been deleted, or its player keeps their profile private."
      >
        <Link href="/" className={buttonVariants()}>
          See public battles
        </Link>
      </EmptyCard>
    )
  }
  if (!battle) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <BattleLoading />
    )
  }

  const own = battle.players.find((player) => player.isMe)
  const others = battle.players.flatMap(({ isMe, account, gears }) =>
    account && !isMe ? { account, gears } : []
  )

  return (
    <>
      <BattleHeader battle={battle} />
      <BattleAccounts accounts={others.map(({ account }) => account)} />
      {/* The server only says how a battle got here to whoever it belongs to. */}
      {battle.source && (
        <EditBattle battle={battle} onSaved={(saved) => mutate(saved, false)} />
      )}
      {/* Side by side where they fit, and each full width without the other. */}
      <div className="flex flex-col gap-3 md:gap-4 lg:flex-row">
        {own?.gears && (
          <OwnGear
            account={battle.player}
            gears={own.gears}
            className="lg:flex-[3_1_0]"
          />
        )}
        <BattleFacts battle={battle} className="lg:flex-[1_1_0]" />
      </div>
      {battle.players.length > 0 ? (
        <>
          <BattleTeams teams={teamsOf(battle)} />
          <PlayerStats battle={battle} />
        </>
      ) : (
        <EmptyCard
          title="No teams or gear"
          description="Battles logged by hand don’t have them. Battles from an uploader or stat.ink do."
        />
      )}
      {others.map(
        ({ account, gears }) =>
          gears && (
            <OwnGear key={account.handle} account={account} gears={gears} />
          )
      )}
      <ReportLink page={battleHref(battle)} />
    </>
  )
}

export function BattleLoading() {
  return (
    <>
      <Loading className="h-90" />
      <Loading className="h-60" />
    </>
  )
}
