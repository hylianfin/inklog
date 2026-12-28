"use client"

import { Confirm } from "@/components/admin/confirm"
import { Button } from "@/components/ui/button"
import { useRefresh } from "@/hooks/use-api"
import { useRequest } from "@/hooks/use-request"
import { type AdminAccount, deletePlayer, setSuspended } from "@/lib/api"
import { count } from "@/lib/battles"

export function AccountActions({ account }: { account: AdminAccount }) {
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()
  const { id, displayName: name } = account

  const save = (change: () => Promise<void>) =>
    run(async () => {
      await change()
      await refresh()
    })

  return (
    <div className="flex gap-2">
      {account.suspendedAt ? (
        <Button
          variant="outline"
          disabled={pending}
          aria-label={`Let ${name} back in`}
          onClick={() => save(() => setSuspended({ id, suspended: false }))}
        >
          Let back in
        </Button>
      ) : (
        <Confirm
          trigger={
            <Button
              variant="outline"
              disabled={pending}
              aria-label={`Suspend ${name}`}
            >
              Suspend
            </Button>
          }
          title={`Suspend ${name}?`}
          description="They’re logged out and can’t log in or upload. Their profile and battles are hidden. You can let them back in later, and they can make their profile public again then."
          action="Suspend"
          onConfirm={() => save(() => setSuspended({ id, suspended: true }))}
        />
      )}
      <Confirm
        trigger={
          <Button
            variant="destructive"
            disabled={pending}
            aria-label={`Delete ${name}`}
          >
            Delete
          </Button>
        }
        title={`Delete ${name}?`}
        description={`This removes @${account.handle}, their API key and ${count(account.battles, "battle", "battles")} for good. It can’t be undone. To only keep them out, suspend them instead.`}
        action="Delete for good"
        onConfirm={() => save(() => deletePlayer({ id }))}
      />
    </div>
  )
}
