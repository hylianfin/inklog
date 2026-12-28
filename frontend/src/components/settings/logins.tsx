"use client"

import { toast } from "sonner"

import { FailedCard } from "@/components/page-states"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { useApi } from "@/hooks/use-api"
import { useRequest } from "@/hooks/use-request"
import { endLogin, endOtherLogins, type Login } from "@/lib/api"
import { onDay, timeAgo } from "@/lib/dates"
import { deviceName } from "@/lib/user-agent"

/** The browsers that are logged in, with a way to log each of them out. */
export function Logins() {
  const { data, error, mutate } = useApi<Login[]>("v1/account/sessions")
  const { pending, run } = useRequest()

  if (!data) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <p role="status" className="text-muted-foreground">
        Loading…
      </p>
    )
  }

  function end(work: () => Promise<void>, message: string) {
    run(async () => {
      await work()
      await mutate()
      toast.success(message, { id: "logins" })
    })
  }

  return (
    <>
      <ul>
        {data.map((login) => {
          const name = deviceName(login.userAgent)
          return (
            <li
              key={login.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t py-3 first:border-t-0 first:pt-0"
            >
              <div className="min-w-0 flex-[1_1_220px]">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {name}
                  {login.isCurrent && <Badge variant="win">This one</Badge>}
                </p>
                <p className="text-sm text-muted-foreground">
                  Logged in {onDay(login.createdAt)}, last used{" "}
                  {timeAgo(login.lastActiveAt).toLowerCase()}
                  {login.network && `, from ${login.network}`}
                </p>
              </div>
              {!login.isCurrent && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  aria-label={`Log out ${name}`}
                  onClick={() => end(() => endLogin(login.id), "Logged out")}
                >
                  Log out
                </Button>
              )}
            </li>
          )
        })}
      </ul>
      <Button
        variant="outline"
        disabled={pending}
        onClick={() => end(endOtherLogins, "Logged out everywhere else")}
        className="mt-3 h-auto min-h-11 whitespace-normal"
      >
        Log out everywhere else, apps too
      </Button>
    </>
  )
}
