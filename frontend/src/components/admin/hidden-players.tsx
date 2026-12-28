"use client"

import { toast } from "sonner"

import { Form, FormFailure, TextField } from "@/components/form-fields"
import { FailedCard, Loading } from "@/components/page-states"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import { useApi } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { useRequest } from "@/hooks/use-request"
import { type HiddenPlayer, setHidden } from "@/lib/api"
import { onDay } from "@/lib/dates"
import { check, required } from "@/lib/validation"

/** Players without an account who asked not to be found. */
export function HiddenPlayers() {
  const { data, error, mutate } = useApi<HiddenPlayer[]>("v1/admin/hidden")
  const { pending: showing, run } = useRequest()
  const { errors, failure, pending, formProps } = useForm<"name" | "number">({
    validate: (values) =>
      check(values, {
        name: required("Enter the name."),
        number: required("Enter the number."),
      }),
    submit: async ({ name, number }) => {
      const tag = { name: name.trim(), number: number.trim().replace("#", "") }
      await setHidden({ ...tag, hidden: true })
      await mutate()
      toast.success(`${tag.name}#${tag.number} is hidden now`, { id: "hidden" })
    },
  })

  return (
    <>
      <Card>
        <CardContent>
          <CardTitle>Hide a player</CardTitle>
          <p className="mt-1 max-w-190 text-muted-foreground">
            For people who aren’t on Inklog and ask to be removed. They can’t be
            found anymore, and their page is gone, also when someone uploads new
            battles with them. Whoever uploaded a battle still sees their name
            in it.
          </p>
          <Form
            // Starts over with empty fields after each new one.
            key={data?.[0] && `${data[0].name}#${data[0].number}`}
            {...formProps}
            className="mt-5"
          >
            <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,260px)_140px_auto]">
              <TextField
                name="name"
                label="Name in the game"
                autoComplete="off"
                maxLength={32}
                error={errors.name}
              />
              <TextField
                name="number"
                label="Number"
                placeholder="1234"
                autoComplete="off"
                maxLength={33}
                error={errors.number}
              />
              <Button
                type="submit"
                disabled={pending}
                className="w-fit sm:mt-7.5"
              >
                {pending ? "Hiding…" : "Hide"}
              </Button>
            </div>
            <div className="mt-4 empty:hidden">
              <FormFailure>{failure}</FormFailure>
            </div>
          </Form>
        </CardContent>
      </Card>
      {!data ? (
        error ? (
          <FailedCard error={error} onRetry={() => mutate()} />
        ) : (
          <Loading className="h-32" />
        )
      ) : (
        data.length > 0 && (
          <Card className="py-1.5 [--card-spacing:--spacing(4)] md:py-2">
            <CardContent>
              <ul>
                {data.map(({ name, number, createdAt }) => (
                  <li
                    key={`${name}#${number}`}
                    className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5 not-first:border-t"
                  >
                    <p className="min-w-0 flex-[1_1_200px]">
                      <span className="font-bold">{name}</span>
                      <span className="text-muted-foreground">#{number}</span>
                    </p>
                    <p className="flex-[1_1_160px] text-sm text-muted-foreground">
                      Hidden {onDay(createdAt)}
                    </p>
                    <Button
                      variant="outline"
                      disabled={showing}
                      aria-label={`Show ${name}#${number} again`}
                      onClick={() =>
                        run(async () => {
                          await setHidden({ name, number, hidden: false })
                          await mutate()
                        })
                      }
                    >
                      Show again
                    </Button>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )
      )}
    </>
  )
}
