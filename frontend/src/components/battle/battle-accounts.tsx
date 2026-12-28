import Link from "next/link"

import { PlayerAvatar } from "@/components/player-avatar"
import type { Account } from "@/lib/api"

/** The other players in a battle who are on Inklog. */
export function BattleAccounts({ accounts }: { accounts: Account[] }) {
  if (accounts.length === 0) return null

  return (
    <section
      aria-labelledby="also-here"
      className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-card px-5 py-3.5 md:px-7"
    >
      <h2 id="also-here" className="font-bold">
        Also in this battle
      </h2>
      <ul className="flex min-w-0 flex-wrap gap-x-6 gap-y-3">
        {accounts.map((account) => (
          <li key={account.handle} className="min-w-0">
            <Link
              href={`/players/${account.handle}`}
              className="group flex min-w-0 items-center gap-2.5 font-semibold text-primary"
            >
              <PlayerAvatar
                name={account.displayName}
                src={account.avatarUrl ?? undefined}
                className="size-9"
                initialClassName="text-base"
              />
              <span className="truncate underline-offset-4 group-hover:underline">
                {account.displayName}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
