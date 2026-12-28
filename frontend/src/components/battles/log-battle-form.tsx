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
  TextField,
} from "@/components/form-fields"
import { FilterTabs } from "@/components/filters"
import { QuickBattleForm } from "@/components/battles/quick-battle-form"
import { Loading, LogInCard } from "@/components/page-states"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useForm } from "@/hooks/use-form"
import { useApi, useMe, useRefresh } from "@/hooks/use-api"
import { logBattle, type NewBattle } from "@/lib/api"
import { modes } from "@/lib/battles"
import { moods, partySizes, results } from "@/lib/battle-choices"
import { type Catalog, namesOf } from "@/lib/game"
import { check, countUpTo, replayCode, required } from "@/lib/validation"

type Fields =
  | "result"
  | "rule"
  | "stage"
  | "weapon"
  | "playedAt"
  | "knockout"
  | "kill"
  | "assist"
  | "death"
  | "special"
  | "inked"
  | "mood"
  | "partySize"
  | "replayCode"
  | "privateNote"

const numbers = [
  { name: "kill", label: "Kills" },
  { name: "assist", label: "Assists" },
  { name: "death", label: "Deaths" },
  { name: "special", label: "Specials" },
] as const

const numberOrNothing = (value: string) =>
  value === "" ? undefined : Number(value)

const forms = [
  { value: "quick", label: "Just the replay code" },
  { value: "full", label: "The whole battle" },
]

export function LogBattleForm() {
  const { me, error } = useMe()
  const [form, setForm] = React.useState("quick")

  if (me === null) {
    return <LogInCard description="Battles are saved to your account." />
  }
  // If the server doesn't answer, saving explains it.
  if (!me && !error) return <Loading className="h-120" />
  return (
    <>
      <FilterTabs
        label="What to log"
        options={forms}
        value={form}
        onChange={setForm}
      />
      {form === "quick" ? <QuickBattleForm /> : <BattleForm />}
    </>
  )
}

function BattleForm() {
  const router = useRouter()
  const { refresh } = useRefresh()
  const { data: catalog } = useApi<Catalog>("v1/catalog")
  // Stays the same if saving has to be tried again, so it's saved once.
  const uuid = React.useRef<string>(undefined)
  const { errors, failure, pending, formProps } = useForm<Fields>({
    validate: (values) =>
      check(values, {
        result: required("Pick how it ended."),
        rule: required("Pick the mode."),
        stage: required("Pick the stage."),
        weapon: required("Pick the weapon you used."),
        kill: countUpTo(99),
        assist: countUpTo(99),
        death: countUpTo(99),
        special: countUpTo(99),
        inked: countUpTo(9999),
        replayCode,
      }),
    submit: async (values) => {
      uuid.current ??= crypto.randomUUID()
      await logBattle({
        uuid: uuid.current,
        result: values.result as NewBattle["result"],
        rule: values.rule,
        stage: values.stage,
        weapon: values.weapon,
        playedAt: values.playedAt
          ? new Date(values.playedAt).toISOString()
          : undefined,
        knockout: values.knockout === "on",
        kill: numberOrNothing(values.kill),
        assist: numberOrNothing(values.assist),
        death: numberOrNothing(values.death),
        special: numberOrNothing(values.special),
        inked: numberOrNothing(values.inked),
        mood: numberOrNothing(values.mood),
        partySize: numberOrNothing(values.partySize),
        replayCode: values.replayCode.trim().toUpperCase() || undefined,
        privateNote: values.privateNote.trim() || undefined,
      })
      await refresh()
      toast.success("Battle saved", { id: "battle" })
      router.push("/battles")
    },
  })

  return (
    <Form {...formProps} className="grid items-start gap-3 md:gap-4 lg:grid-cols-2">
      <Card>
        <CardContent>
          <CardTitle className="mb-5">The battle</CardTitle>
          <FieldGroup>
            <ChoiceField
              name="result"
              label="Result"
              options={results}
              error={errors.result}
            />
            <Field orientation="horizontal" className="w-fit gap-3">
              <Switch id="knockout" name="knockout" />
              <FieldLabel htmlFor="knockout">It ended in a knockout</FieldLabel>
            </Field>
            <SelectField
              name="rule"
              label="Mode"
              options={modes}
              placeholder="Pick a mode"
              error={errors.rule}
            />
            <SelectField
              name="stage"
              label="Stage"
              options={namesOf(catalog?.stages)}
              placeholder="Pick a stage"
              error={errors.stage}
            />
            <SelectField
              name="weapon"
              label="Weapon"
              options={namesOf(catalog?.weapons)}
              placeholder="Pick a weapon"
              error={errors.weapon}
            />
            <TextField
              name="playedAt"
              label="Played at"
              type="datetime-local"
              hint="Leave it empty if you just finished."
            />
          </FieldGroup>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:gap-4">
        <Card>
          <CardContent>
            <CardTitle className="mb-5">Your numbers</CardTitle>
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
              {numbers.map((field) => (
                <TextField
                  key={field.name}
                  name={field.name}
                  label={field.label}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={2}
                  error={errors[field.name]}
                />
              ))}
              <TextField
                name="inked"
                label="Turf inked"
                hint="In points, such as 1123."
                inputMode="numeric"
                autoComplete="off"
                maxLength={4}
                className="col-span-2"
                error={errors.inked}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <CardTitle className="mb-5">Anything else?</CardTitle>
            <FieldGroup>
              <ChoiceField name="mood" label="How did it feel?" options={moods} />
              <ChoiceField
                name="partySize"
                label="Who did you queue with?"
                options={partySizes}
              />
              <ReplayCodeField error={errors.replayCode} />
              <Field>
                <FieldLabel htmlFor="privateNote">Note</FieldLabel>
                <Textarea
                  id="privateNote"
                  name="privateNote"
                  maxLength={2000}
                  aria-describedby="privateNote-hint"
                />
                <FieldDescription id="privateNote-hint">
                  Only you can see it.
                </FieldDescription>
              </Field>
            </FieldGroup>
          </CardContent>
        </Card>

        <FormFailure>{failure}</FormFailure>
        <Button
          type="submit"
          size="lg"
          disabled={pending}
          className="w-full sm:w-fit"
        >
          {pending ? "Saving…" : "Save battle"}
        </Button>
      </div>
    </Form>
  )
}
