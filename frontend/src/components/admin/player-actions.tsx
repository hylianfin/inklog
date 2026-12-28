"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Confirm } from "@/components/admin/confirm"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { useRefresh } from "@/hooks/use-api"
import { useRequest } from "@/hooks/use-request"
import {
  type AdminAccount,
  deletePlayer,
  logOutPlayer,
  resetProfile,
  setSuspended,
} from "@/lib/api"
import { count } from "@/lib/battles"

/** What an admin can do about an account, from mild to final. */
export function PlayerActions({ account }: { account: AdminAccount }) {
  const router = useRouter()
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()
  const { id, handle, displayName: name } = account

  const save = (change: () => Promise<void>, message: string) =>
    run(async () => {
      await change()
      await refresh()
      toast.success(message, { id: "account" })
    })

  if (account.role === "admin") {
    return (
      <Card>
        <CardContent>
          <CardTitle>Actions</CardTitle>
          <p className="mt-1 text-pretty text-muted-foreground">
            Admins can’t suspend, change or delete each other, or themselves.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent>
        <CardTitle>Actions</CardTitle>
        <ul className="mt-1.5 -mb-3">
          <Action
            title="Log out everywhere"
            description="In browsers and in apps. They can log in again."
          >
            <Confirm
              trigger={
                <Button variant="outline" disabled={pending}>
                  Log out
                </Button>
              }
              title={`Log ${name} out everywhere?`}
              description="In browsers and in apps. They can log in again. Their uploader key keeps working."
              action="Log them out"
              onConfirm={() =>
                save(() => logOutPlayer({ id }), "Logged out everywhere")
              }
            />
          </Action>
          <Action
            title="Reset profile"
            description="For a name, bio or picture that breaks the rules."
          >
            <Confirm
              trigger={
                <Button variant="outline" disabled={pending}>
                  Reset
                </Button>
              }
              title={`Reset the profile of ${name}?`}
              description={`Their name becomes “${handle}”, and their bio and picture are removed. They can pick new ones.`}
              action="Reset it"
              onConfirm={() =>
                save(() => resetProfile({ id }), "Profile reset")
              }
            />
          </Action>
          {account.suspendedAt ? (
            <Action
              title="Let back in"
              description="They can log in and upload again. Their profile stays private until they open it."
            >
              <Button
                variant="outline"
                disabled={pending}
                onClick={() =>
                  save(
                    () => setSuspended({ id, suspended: false }),
                    `${name} can log in again`
                  )
                }
              >
                Let in
              </Button>
            </Action>
          ) : (
            <Action
              title="Suspend"
              description="Keeps them out and hides their profile. You can undo it."
            >
              <Confirm
                trigger={
                  <Button variant="outline" disabled={pending}>
                    Suspend
                  </Button>
                }
                title={`Suspend ${name}?`}
                description="They’re logged out and can’t log in or upload. Their profile and battles are hidden. You can let them back in later, and they can make their profile public again then."
                action="Suspend"
                onConfirm={() =>
                  save(
                    () => setSuspended({ id, suspended: true }),
                    `${name} is suspended`
                  )
                }
              />
            </Action>
          )}
          <Action
            title="Delete account"
            description="Removes the account and its battles for good."
          >
            <Confirm
              trigger={
                <Button variant="destructive" disabled={pending}>
                  Delete
                </Button>
              }
              title={`Delete ${name}?`}
              description={`This removes @${handle}, their uploader key and ${count(account.battles, "battle", "battles")} for good. It can’t be undone. To only keep them out, suspend them instead.`}
              action="Delete for good"
              onConfirm={() =>
                run(async () => {
                  await deletePlayer({ id })
                  toast.success(`@${handle} is deleted`, { id: "account" })
                  // Not a page to come back to.
                  router.replace("/admin/players")
                })
              }
            />
          </Action>
        </ul>
      </CardContent>
    </Card>
  )
}

function Action({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <li className="flex items-center justify-between gap-4 py-4 not-first:border-t">
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm text-pretty text-muted-foreground">
          {description}
        </p>
      </div>
      {children}
    </li>
  )
}
