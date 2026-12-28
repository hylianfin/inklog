"use client"

import * as React from "react"
import Link from "next/link"
import { cn } from "cn"

import { PlayerActions } from "@/components/admin/player-actions"
import { AccountBadges } from "@/components/admin/players"
import { EmptyCard } from "@/components/empty-card"
import { FailedCard, Loading } from "@/components/page-states"
import { PlayerAvatar } from "@/components/player-avatar"
import { LogRow } from "@/components/settings/activity"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { useApi } from "@/hooks/use-api"
import { type AdminAccountDetails, isMissing } from "@/lib/api"
import { count } from "@/lib/battles"
import { dateAndTime, dayName, onDay, timeAgo } from "@/lib/dates"

/** The latest entries of the log that are shown at first. */
const SHOWN = 8

/** What helps to see whether something is wrong with an account. */
export function PlayerAccount({ handle }: { handle: string }) {
  const { data, error, mutate } = useApi<AdminAccountDetails>(
    `v1/admin/players/${encodeURIComponent(handle)}`
  )

  if (isMissing(error)) {
    return (
      <EmptyCard
        title="No such account"
        description={`Nobody is called @${handle}. They may have changed their handle, or the account was deleted.`}
      />
    )
  }
  if (!data) {
    return error ? (
      <FailedCard error={error} onRetry={() => mutate()} />
    ) : (
      <Loading className="h-120" />
    )
  }
  const { account } = data

  return (
    <>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-center gap-4">
          <PlayerAvatar
            name={account.displayName}
            src={account.avatarUrl ?? undefined}
            className="size-14"
            initialClassName="text-2xl"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h1 className="text-3xl font-extrabold tracking-[-0.025em] wrap-anywhere">
                {account.displayName}
              </h1>
              <AccountBadges account={account} />
            </div>
            <p className="text-muted-foreground">@{account.handle}</p>
          </div>
        </div>
        {account.isPublic && (
          <Link
            href={`/players/${account.handle}`}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            See their profile
          </Link>
        )}
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Facts details={data} />
          <Activity details={data} />
        </div>
        <PlayerActions account={account} />
      </div>
    </>
  )
}

function Facts({
  details: { account, bio, browsers, apps, key },
}: {
  details: AdminAccountDetails
}) {
  const facts = [
    { label: "Email", value: account.email },
    {
      label: "Logs in with",
      value: !account.hasDiscord
        ? "Password"
        : account.hasPassword
          ? "Discord or password"
          : "Discord",
    },
    { label: "Joined", value: dayName(account.joinedAt) },
    {
      label: "Last active",
      value: account.lastActiveAt
        ? timeAgo(account.lastActiveAt)
        : "Not logged in",
    },
    {
      label: "Logged in on",
      value: `${count(browsers, "browser", "browsers")}, ${count(apps, "app", "apps")}`,
    },
    {
      label: "Uploader key",
      value: key?.lastUsedAt ? `Used ${onDay(key.lastUsedAt)}` : "Never used",
    },
    {
      label: "Battles",
      value: account.isPublic ? (
        <Link
          href={`/admin/battles?${new URLSearchParams({ player: account.handle, show: "all" })}`}
          className="text-primary underline-offset-4 hover:underline"
        >
          {account.battles.toLocaleString("en-US")}
        </Link>
      ) : (
        account.battles.toLocaleString("en-US")
      ),
    },
    account.suspendedAt
      ? { label: "Suspended", value: dateAndTime(account.suspendedAt) }
      : {
          label: "Profile",
          value: account.isPublic ? "Public" : "Private",
        },
  ]

  return (
    <Card>
      <CardContent>
        <CardTitle>Account</CardTitle>
        <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4">
          {facts.map(({ label, value }) => (
            <div
              key={label}
              // An email address needs the space on phones.
              className="min-w-0 max-sm:first:col-span-2"
            >
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="font-semibold wrap-anywhere">{value}</dd>
            </div>
          ))}
          <div className="col-span-2">
            <dt className="text-sm text-muted-foreground">Bio</dt>
            <dd className="wrap-anywhere whitespace-pre-line">
              {bio ?? "None"}
            </dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  )
}

function Activity({ details: { activity } }: { details: AdminAccountDetails }) {
  const [all, setAll] = React.useState(false)

  return (
    <Card>
      <CardContent>
        <CardTitle>Recent activity</CardTitle>
        {activity.length === 0 ? (
          <p className="mt-1 text-muted-foreground">
            Nothing in the last 90 days.
          </p>
        ) : (
          <ul className="mt-1.5 -mb-2">
            {(all ? activity : activity.slice(0, SHOWN)).map((entry) => (
              <LogRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}
        {!all && activity.length > SHOWN && (
          <Button
            variant="outline"
            onClick={() => setAll(true)}
            className="mt-4"
          >
            Show more
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
