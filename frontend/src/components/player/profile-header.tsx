import Image from "next/image"
import Link from "next/link"
import { cn } from "cn"

import { FollowButton } from "@/components/player/follow-button"
import { PlayerAvatar } from "@/components/player-avatar"
import { buttonVariants } from "@/components/ui/button"
import type { Profile } from "@/lib/api"
import { count } from "@/lib/battles"
import { monthAndYear } from "@/lib/dates"
// Imported, so that its address changes when the picture does.
import banner from "../../../public/images/player-banner.webp"

export function ProfileHeader({ player }: { player: Profile }) {
  return (
    <ProfileBanner
      name={player.displayName}
      avatarUrl={player.avatarUrl}
      action={
        player.isMe ? (
          <Link
            href="/settings"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "hidden px-4.5 md:inline-flex"
            )}
          >
            Edit profile
          </Link>
        ) : (
          <FollowButton player={player} className="ml-auto" />
        )
      }
    >
      <p className="text-[0.9375rem] text-muted-foreground md:text-base">
        @{player.handle}
        <span className="hidden md:inline">
          , {count(player.followers, "follower", "followers")}. Joined{" "}
          {monthAndYear(player.joinedAt)}.
        </span>
      </p>
      {player.bio && <p className="mt-1 hidden md:block">{player.bio}</p>}
    </ProfileBanner>
  )
}

/** The banner of a player's page, with their picture and name. */
export function ProfileBanner({
  name,
  number,
  avatarUrl,
  action,
  children,
}: {
  name: string
  /** The number of their Splashtag, shown after the name. */
  number?: string
  avatarUrl?: string | null
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="-mx-4 md:mx-0 md:overflow-hidden md:rounded-xl md:bg-card">
      <Image
        src={banner}
        alt=""
        sizes="(min-width: 1228px) 1180px, 100vw"
        loading="eager"
        fetchPriority="high"
        className="h-29.5 w-full object-cover object-top-right md:h-42 md:object-top"
      />
      <div className="-mt-8.5 flex items-end gap-3.5 px-4 md:mt-0 md:flex-wrap md:gap-x-5 md:gap-y-3 md:px-7 md:pb-6">
        <PlayerAvatar
          name={name}
          src={avatarUrl ?? undefined}
          initialClassName="text-5xl"
          className="size-24 rounded-3xl border-4 border-background md:-mt-13 md:size-30.5 md:rounded-4xl md:border-5 md:border-card"
        />
        <div className="pb-0.5 md:flex-[1_1_260px] md:pt-3 md:pb-0">
          <h1 className="text-3xl leading-[1.15] font-extrabold tracking-[-0.03em] md:text-4xl">
            {name}
            {number && (
              <span className="font-bold text-muted-foreground">#{number}</span>
            )}
          </h1>
          {children}
        </div>
        {action}
      </div>
    </section>
  )
}
