"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import {
  ChoiceField,
  Form,
  FormFailure,
  ReplayCodeField,
  SelectField,
} from "@/components/form-fields"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { useForm } from "@/hooks/use-form"
import { useRefresh } from "@/hooks/use-api"
import { logBattle, type NewBattle } from "@/lib/api"
import { results } from "@/lib/battle-choices"
import { battleHref, modes } from "@/lib/battles"
import { check, replayCode, required } from "@/lib/validation"

type Fields = "replayCode" | "result" | "rule" | "privateNote"

/** Saves a battle to come back to. Only the replay code is needed. */
export function QuickBattleForm() {
  const router = useRouter()
  const { refresh } = useRefresh()
  // Stays the same if saving has to be tried again, so it's saved once.
  const uuid = React.useRef<string>(undefined)
  const { errors, failure, pending, formProps } = useForm<Fields>({
    validate: (values) =>
      check(values, {
        replayCode: (value) =>
          required("Enter the replay code.")(value) ?? replayCode(value),
      }),
    submit: async (values) => {
      uuid.current ??= crypto.randomUUID()
      const battle = await logBattle({
        uuid: uuid.current,
        replayCode: values.replayCode.trim().toUpperCase(),
        result: (values.result || undefined) as NewBattle["result"],
        rule: values.rule || undefined,
        privateNote: values.privateNote.trim() || undefined,
      })
      await refresh()
      toast.success("Battle saved", { id: "battle" })
      router.push(battleHref(battle))
    },
  })

  return (
    <Form {...formProps} className="max-w-160">
      <Card>
        <CardContent>
          <FieldGroup>
            <ReplayCodeField
              hint="At the lobby terminal, open View Replays and upload the battle to get one."
              error={errors.replayCode}
            />
            <ChoiceField
              name="result"
              label="Result, if you like"
              options={results}
            />
            <SelectField
              name="rule"
              label="Mode, if you like"
              options={modes}
              placeholder="Pick a mode"
            />
            <Field>
              <FieldLabel htmlFor="quickNote">Note</FieldLabel>
              <Textarea
                id="quickNote"
                name="privateNote"
                maxLength={2000}
                aria-describedby="quickNote-hint"
              />
              <FieldDescription id="quickNote-hint">
                Only you can see it.
              </FieldDescription>
            </Field>
            <FormFailure>{failure}</FormFailure>
            <Button
              type="submit"
              size="lg"
              disabled={pending}
              className="w-full sm:w-fit"
            >
              {pending ? "Saving…" : "Save battle"}
            </Button>
          </FieldGroup>
        </CardContent>
      </Card>
    </Form>
  )
}
