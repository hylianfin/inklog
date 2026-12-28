"use client"

import * as React from "react"
import { PencilIcon } from "lucide-react"
import { toast } from "sonner"

import {
  ChoiceField,
  Form,
  FormFailure,
  ReplayCodeField,
  SelectField,
  TextField,
} from "@/components/form-fields"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { useApi, useRefresh } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { type FullBattle, type NewBattle, updateBattle } from "@/lib/api"
import { moods, partySizes, results } from "@/lib/battle-choices"
import { type Catalog, namesOf } from "@/lib/game"
import { CURRENT_GAME, modesOf } from "@/lib/games"
import { check, replayCode } from "@/lib/validation"

type Fields =
  | "replayCode"
  | "result"
  | "rule"
  | "stage"
  | "weapon"
  | "partySize"
  | "mood"
  | "tags"
  | "note"
  | "privateNote"

/** For whoever a battle belongs to: adds what the game doesn't record. */
export function EditBattle({
  battle,
  onSaved,
}: {
  battle: FullBattle
  onSaved: (battle: FullBattle) => void
}) {
  const [open, setOpen] = React.useState(false)

  if (!open) {
    return (
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="w-fit"
      >
        <PencilIcon />
        {battle.replayCode || battle.game !== CURRENT_GAME
          ? "Edit details"
          : "Add a replay code or a note"}
      </Button>
    )
  }
  return (
    <EditForm
      battle={battle}
      onClose={() => setOpen(false)}
      onSaved={onSaved}
    />
  )
}

function EditForm({
  battle,
  onClose,
  onSaved,
}: {
  battle: FullBattle
  onClose: () => void
  onSaved: (battle: FullBattle) => void
}) {
  // What the game recorded can't be changed.
  const byHand = battle.source === "manual"
  const hasReplays = battle.game === CURRENT_GAME
  const { refresh } = useRefresh()
  const { data: catalog } = useApi<Catalog>(
    byHand ? `v1/catalog?game=${battle.game}` : null
  )
  const { errors, failure, pending, formProps } = useForm<Fields>({
    validate: (values) => 
      check(values, {
        ...(hasReplays && { replayCode }),
        tags: checkTags,
      }),
    submit: async (values) => {
      const saved = await updateBattle(battle.id, {
        replayCode: values.replayCode?.trim().toUpperCase() || null,
        partySize: Number(values.partySize) || null,
        mood: Number(values.mood) || null,
        tags: splitTags(values.tags).length > 0 ? splitTags(values.tags) : null,
        note: values.note.trim() || null,
        privateNote: values.privateNote.trim() || null,
        ...(byHand && {
          result: (values.result || undefined) as NewBattle["result"],
          rule: values.rule || undefined,
          stage: values.stage || undefined,
          weapon: values.weapon || undefined,
        }),
      })
      onSaved(saved)
      onClose()
      toast.success("Battle updated", { id: "battle" })
      // Lists and totals elsewhere show it too.
      void refresh()
    },
  })

  return (
    <Card>
      <CardContent>
        <CardTitle className="mb-5">Edit details</CardTitle>
        <Form {...formProps}>
          <div className="grid items-start gap-5 md:grid-cols-2">
            {byHand && (
              <>
                <ChoiceField
                  name="result"
                  label="Result"
                  options={results}
                  defaultValue={battle.result ?? undefined}
                />
                <SelectField
                  name="rule"
                  label="Mode"
                  options={modesOf(battle.game)}
                  placeholder="Pick a mode"
                  defaultValue={battle.rule?.name}
                />
                <SelectField
                  // Starts over with the saved one once the names have loaded.
                  key={`stage ${!!catalog}`}
                  name="stage"
                  label="Stage"
                  options={namesOf(catalog?.stages)}
                  placeholder="Pick a stage"
                  defaultValue={battle.stage?.name}
                />
                <SelectField
                  key={`weapon ${!!catalog}`}
                  name="weapon"
                  label="Weapon"
                  options={namesOf(catalog?.weapons)}
                  placeholder="Pick a weapon"
                  defaultValue={battle.weapon?.name}
                />
              </>
            )}
            {hasReplays && (
              <ReplayCodeField
                defaultValue={battle.replayCode ?? ""}
                error={errors.replayCode}
              />
            )}
            <TextField
              name="tags"
              label="Tags"
              hint="Separate them with commas."
              defaultValue={battle.tags.join(", ")}
              autoComplete="off"
              error={errors.tags}
            />
            <ChoiceField
              name="partySize"
              label="Who did you queue with?"
              options={partySizes}
              defaultValue={battle.partySize?.toString()}
            />
            <ChoiceField
              name="mood"
              label="How did it feel?"
              options={moods}
              defaultValue={battle.mood?.toString()}
            />
            <NoteField
              name="note"
              label="Note for everyone"
              defaultValue={battle.note}
            />
            <NoteField
              name="privateNote"
              label="Private note, only for you"
              defaultValue={battle.privateNote}
            />
          </div>
          <div className="mt-5 grid gap-4">
            <FormFailure>{failure}</FormFailure>
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Save"}
              </Button>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
            </div>
          </div>
        </Form>
      </CardContent>
    </Card>
  )
}

function NoteField({
  name,
  label,
  defaultValue,
}: {
  name: Fields
  label: string
  defaultValue?: string | null
}) {
  const id = React.useId()
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        name={name}
        maxLength={2000}
        defaultValue={defaultValue ?? ""}
      />
    </Field>
  )
}

const splitTags = (value: string) => [
  ...new Set(
    value
      .split(",")
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean)
  ),
]

/** The same limits as the server's. */
function checkTags(value: string) {
  const tags = splitTags(value)
  if (tags.length > 10) return "Use 10 tags at most."
  return tags.some((tag) => tag.length > 24)
    ? "Keep each tag to 24 characters."
    : undefined
}
