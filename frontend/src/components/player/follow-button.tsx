"use client"

import { useRouter } from "next/navigation"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { useMe, useRefresh } from "@/hooks/use-api"
import { useRequest } from "@/hooks/use-request"
import { setFollowing } from "@/lib/api"

export function FollowButton({
  player,
  className,
}: {
  player: { handle: string; displayName: string; isFollowing: boolean }
  className?: string
}) {
  const router = useRouter()
  const { me } = useMe()
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()
  const following = player.isFollowing

  return (
    <Button
      variant={following ? "secondary" : "outline"}
      disabled={pending}
      aria-label={`${following ? "Unfollow" : "Follow"} ${player.displayName}`}
      className={cn("w-27 px-0", className)}
      // The button only changes once the server has saved it.
      onClick={() => {
        if (!me) return router.push("/login")
        run(async () => {
          await setFollowing({ handle: player.handle, following: !following })
          await refresh()
        })
      }}
    >
      {following ? "Following" : "Follow"}
    </Button>
  )
}
