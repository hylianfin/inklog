"use client"

import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { useRefresh } from "@/hooks/use-api"
import { useRequest } from "@/hooks/use-request"
import { type Me, updateProfile } from "@/lib/api"

export function PrivacySwitch({ me }: { me: Me }) {
  const { refresh } = useRefresh()
  const { pending, run } = useRequest()

  return (
    <Field orientation="horizontal" className="gap-4">
      <FieldContent>
        <FieldLabel htmlFor="is-public" className="text-base">
          Public profile
        </FieldLabel>
        <FieldDescription id="is-public-hint" className="text-[0.9375rem]">
          Anyone can see your stats and battles. Turn it off to keep them to
          yourself.
        </FieldDescription>
      </FieldContent>
      <Switch
        id="is-public"
        aria-describedby="is-public-hint"
        checked={me.isPublic}
        disabled={pending}
        // The switch only moves once the server has saved the change.
        onCheckedChange={(next) =>
          run(async () => {
            await updateProfile({ isPublic: next })
            await refresh()
          })
        }
      />
    </Field>
  )
}
