"use client"

import { toast } from "sonner"

import { Confirm } from "@/components/admin/confirm"
import { FailedCard, Loading } from "@/components/page-states"
import { LogRow } from "@/components/settings/activity"
import { Button } from "@/components/ui/button"
import { useApi, useRefresh } from "@/hooks/use-api"
import { useRequest } from "@/hooks/use-request"
import {
  type AdminAccount,
  type AdminAccountDetails,
  logOutPlayer,
  resetProfile,
} from "@/lib/api"
import { count } from "@/lib/battles"
import { onDay } from "@/lib/dates"

/** The latest entries of the log that are shown. */
const SHOWN = 8

/** What helps to see whether something is wrong with an account. */
export function AccountDetails({ account }: { account: AdminAccount }) {
  const { data, error, mutate } = useApi<AdminAccountDetails>(
    `v1/admin/players/${account.id}`
  )
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()
  const { id, displayName: name } = account

  if (!data) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <Loading className="h-40" />
    )
  }

  const save = (change: () => Promise<void>, message: string) =>
    run(async () => {
      await change()
      await refresh()
      toast.success(message, { id: "account" })
    })

  return (
    <div className="grid gap-x-10 gap-y-5 rounded-lg bg-background p-4 md:grid-cols-2 md:p-5">
      <div className="grid content-start gap-4">
        <section>
          <h3 className="font-bold">Bio</h3>
          <p className="wrap-anywhere whitespace-pre-line text-muted-foreground">
            {data.bio ?? "None"}
          </p>
        </section>
        <section>
          <h3 className="font-bold">Logged in</h3>
          <p className="text-muted-foreground">
            {count(data.browsers, "browser", "browsers")},{" "}
            {count(data.apps, "app", "apps")}
          </p>
        </section>
        <section>
          <h3 className="font-bold">API key</h3>
          <p className="text-muted-foreground">
            {data.key?.lastUsedAt
              ? `Last used ${onDay(data.key.lastUsedAt)}`
              : "Never used"}
          </p>
        </section>
        {account.role !== "admin" && (
          <div className="flex flex-wrap gap-2">
            <Confirm
              trigger={
                <Button variant="outline" disabled={pending}>
                  Log out everywhere
                </Button>
              }
              title={`Log ${name} out everywhere?`}
              description="In browsers and in apps. They can log in again. Their API key keeps working."
              action="Log them out"
              onConfirm={() =>
                save(() => logOutPlayer({ id }), "Logged out everywhere")
              }
            />
            <Confirm
              trigger={
                <Button variant="outline" disabled={pending}>
                  Reset profile
                </Button>
              }
              title={`Reset the profile of ${name}?`}
              description={`Their name becomes “${account.handle}”, and their bio and picture are removed. They can pick new ones. Use it for names and texts that break the rules.`}
              action="Reset it"
              onConfirm={() =>
                save(() => resetProfile({ id }), "Profile reset")
              }
            />
          </div>
        )}
      </div>
      <section>
        <h3 className="font-bold">Recent activity</h3>
        {data.activity.length === 0 ? (
          <p className="text-muted-foreground">Nothing in the last 90 days</p>
        ) : (
          <ul>
            {data.activity.slice(0, SHOWN).map((entry) => (
              <LogRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
