"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { Dialog } from "@base-ui/react/dialog"
import { cn } from "cn"
import { ArrowLeftIcon, ArrowRightIcon, XIcon } from "lucide-react"

import { FilterTabs } from "@/components/filters"
import { Form, FormFailure, TextField } from "@/components/form-fields"
import { ImportProgress } from "@/components/import/import-progress"
import {
  importsPath,
  isActive,
  startFileImport,
  startTokenImport,
  type ImportJob,
} from "@/components/import/import-api"
import { Button, buttonVariants } from "@/components/ui/button"
import { FieldGroup } from "@/components/ui/field"
import { get, useRefresh } from "@/hooks/use-api"
import { useForm } from "@/hooks/use-form"
import { isLoggedOut } from "@/lib/api"
import { CURRENT_GAME, gameOptions, type GameSlug } from "@/lib/games"
import { check, required } from "@/lib/validation"

type Method = "file" | "token"

const methods = [
  { value: "file", label: "Upload a file" },
  { value: "token", label: "Use a token" },
]

/** Where to look on a screenshot, in percent of its size. */
type Spot = { left: number; top: number; width: number; height: number }

type Slide = {
  title: string
  text: React.ReactNode
  image?: { src: string; alt: string; spots: Spot[] }
}

const openProfile: Slide = {
  title: "Open your stat.ink profile",
  text: (
    <>
      On{" "}
      <a
        href="https://stat.ink/profile"
        target="_blank"
        rel="noreferrer"
        className="font-semibold text-primary underline underline-offset-4"
      >
        stat.ink
      </a>
      , open the menu under your name and choose{" "}
      <strong>Profile and Settings</strong>.
    </>
  ),
  image: {
    src: "/import-guide/profile-menu.png",
    alt: "The menu under your name on stat.ink, open at Profile and Settings",
    spots: [{ left: 19.4, top: 32.5, width: 16, height: 5.8 }],
  },
}

const pasteToken =
  "Inklog uses the token once, to check that the battles are yours, and doesn’t keep it."

/** The older games each have one way: see their slides. */
const olderSlides: Record<
  Exclude<GameSlug, "splatoon-3">,
  { method: Method; steps: Slide[] }
> = {
  splatoon: {
    method: "file",
    steps: [
      openProfile,
      {
        title: "Download your battles",
        text: (
          <>
            Under <strong>Export (Splatoon 1)</strong>, choose{" "}
            <strong>JSON (stat.ink format, gzipped)</strong>.
          </>
        ),
      },
      {
        title: "Add the file here",
        text: "Pick the file you just downloaded. You don’t need to unzip it.",
      },
    ],
  },
  "splatoon-2": {
    method: "token",
    steps: [
      openProfile,
      {
        title: "Copy your token",
        text: (
          <>
            Choose <strong>Show your API Token</strong> and copy it. stat.ink has
            no file with everything from Splatoon 2, so this is the way to get
            it all.
          </>
        ),
        image: {
          src: "/import-guide/api-token.png",
          alt: "The API Token row of the stat.ink profile",
          spots: [{ left: 17.6, top: 50.8, width: 23.2, height: 8.4 }],
        },
      },
      { title: "Paste it here", text: pasteToken },
    ],
  },
}

const slides: Record<Method, Slide[]> = {
  file: [
    openProfile,
    {
      title: "Download your battles",
      text: (
        <>
          Under <strong>Export (Splatoon 3)</strong>, choose{" "}
          <strong>JSON (stat.ink format, gzipped)</strong>.
        </>
      ),
      image: {
        src: "/import-guide/export-button.png",
        alt: "The export buttons on stat.ink. The first one is JSON, stat.ink format",
        spots: [{ left: 7.8, top: 46.3, width: 85, height: 22 }],
      },
    },
    {
      title: "Add the file here",
      text: "Pick the file you just downloaded. You don’t need to unzip it.",
    },
  ],
  token: [
    openProfile,
    {
      title: "Copy your screen name and token",
      text: (
        <>
          Note your <strong>Screen Name</strong>, then choose{" "}
          <strong>Show your API Token</strong> and copy it.
        </>
      ),
      image: {
        src: "/import-guide/api-token.png",
        alt: "The Screen Name and API Token rows of the stat.ink profile",
        spots: [
          { left: 17.6, top: 10.8, width: 9.8, height: 5 },
          { left: 17.6, top: 50.8, width: 23.2, height: 8.4 },
        ],
      },
    },
    {
      title: "Paste them here",
      text: pasteToken,
    },
  ],
}

/** A button that opens the guide. Everything happens in the pop-up. */
export function ImportGuide({
  children = "Import from stat.ink",
  game = CURRENT_GAME,
  ...props
}: React.ComponentProps<typeof Button> & {
  /** The game that's picked when it opens. */
  game?: GameSlug
}) {
  const { refresh } = useRefresh()

  return (
    // Not as soon as an import ends: the page behind may then drop this button,
    // and the pop-up with it, before anyone has read the result.
    <Dialog.Root onOpenChange={(open) => void (open || refresh())}>
      <Dialog.Trigger render={<Button {...props} />}>{children}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/30 duration-150 data-closed:animate-out data-closed:fade-out-0 data-open:animate-in data-open:fade-in-0" />
        <Dialog.Popup className="fixed inset-x-0 bottom-0 z-50 max-h-dvh overflow-y-auto rounded-t-2xl bg-popover p-5 text-popover-foreground outline-none data-closed:animate-out data-closed:fade-out-0 data-open:animate-in data-open:fade-in-0 motion-safe:duration-150 sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%-2rem)] sm:max-w-140 sm:-translate-1/2 sm:rounded-2xl sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <Dialog.Title className="text-xl font-bold tracking-[-0.01em]">
              Import from stat.ink
            </Dialog.Title>
            <Dialog.Close
              render={<Button variant="ghost" size="icon" />}
              className="-mt-2 -mr-2"
            >
              <XIcon />
              <span className="sr-only">Close</span>
            </Dialog.Close>
          </div>
          <Guide openedFor={game} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Guide({ openedFor }: { openedFor: GameSlug }) {
  const [game, setGame] = React.useState(openedFor)
  const [chosenMethod, setMethod] = React.useState<Method>("file")
  const [index, setIndex] = React.useState(0)
  const [job, setJob] = React.useState<ImportJob>()
  const heading = React.useRef<HTMLHeadingElement>(null)

  // Reopened during an import: carry on where it is.
  React.useEffect(() => {
    let closed = false
    get<ImportJob[]>(importsPath).then(
      (jobs) => {
        const active = jobs.find(isActive)
        if (active && !closed) setJob(active)
      },
      () => {} // Logged out, or offline. Starting an import says so.
    )
    return () => {
      closed = true
    }
  }, [])

  const { method, steps } =
    game === CURRENT_GAME
      ? { method: chosenMethod, steps: slides[chosenMethod] }
      : olderSlides[game]

  function show(next: number) {
    setIndex(next)
    // The button that was pressed may be gone, so move focus to the new slide.
    requestAnimationFrame(() => heading.current?.focus())
  }

  if (job) {
    return (
      <ImportProgress
        key={job.id}
        job={job}
        onRetry={() => {
          setJob(undefined)
          show(steps.length - 1)
        }}
      />
    )
  }

  const slide = steps[index]
  const isLast = index === steps.length - 1

  return (
    <>
      <div className="mt-3 flex flex-wrap gap-2">
        <FilterTabs
          label="Game"
          options={gameOptions}
          value={game}
          onChange={(value) => {
            setGame(value as GameSlug)
            setIndex(0)
          }}
        />
        {game === CURRENT_GAME && (
          <FilterTabs
            label="How to import"
            options={methods}
            value={method}
            onChange={(value) => {
              setMethod(value as Method)
              setIndex(0)
            }}
          />
        )}
      </div>

      <div
        key={`${game}-${method}-${index}`}
        className="mt-5 motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in-0 motion-safe:slide-in-from-right-3"
      >
        {slide.image && <Screenshot {...slide.image} />}
        <p className="text-sm font-semibold text-muted-foreground">
          Step {index + 1} of {steps.length}
        </p>
        <h3
          ref={heading}
          tabIndex={-1}
          className="mt-0.5 text-lg font-bold outline-none"
        >
          {slide.title}
        </h3>
        <p className="mt-1">{slide.text}</p>
        {isLast &&
          (method === "file" ? (
            <FileForm onStart={setJob} />
          ) : (
            <TokenForm key={game} game={game} onStart={setJob} />
          ))}
      </div>

      <div className="mt-6 flex min-h-11 items-center justify-between">
        <Button
          variant="outline"
          onClick={() => show(index - 1)}
          className={index === 0 ? "invisible" : undefined}
        >
          <ArrowLeftIcon data-icon="inline-start" />
          Back
        </Button>
        <Dots count={steps.length} current={index} />
        <Button
          onClick={() => show(index + 1)}
          className={isLast ? "invisible" : undefined}
        >
          Next
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </div>
    </>
  )
}

function Screenshot({ src, alt, spots }: NonNullable<Slide["image"]>) {
  return (
    <div className="relative mb-4 aspect-video overflow-hidden rounded-lg border bg-white">
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(min-width: 640px) 512px, 100vw"
        className="object-cover"
      />
      {spots.map((spot) => (
        <span
          key={spot.top}
          aria-hidden="true"
          style={{
            left: `${spot.left}%`,
            top: `${spot.top}%`,
            width: `${spot.width}%`,
            height: `${spot.height}%`,
          }}
          className="absolute rounded-md outline-3 outline-primary"
        />
      ))}
    </div>
  )
}

function Dots({ count, current }: { count: number; current: number }) {
  return (
    <div aria-hidden="true" className="flex gap-2">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={`size-2 rounded-full ${i === current ? "bg-primary" : "bg-input"}`}
        />
      ))}
    </div>
  )
}

/** Offers a way to log in when that's why an import couldn't start. */
function useStart(onStart: (job: ImportJob) => void) {
  const [loggedOut, setLoggedOut] = React.useState(false)

  async function start(request: Promise<ImportJob>) {
    setLoggedOut(false)
    try {
      onStart(await request)
    } catch (error) {
      setLoggedOut(isLoggedOut(error))
      if (isLoggedOut(error)) throw new Error("Log in to import your battles.")
      throw error
    }
  }

  const logIn = loggedOut && (
    <Link
      href="/login"
      className={cn(buttonVariants({ variant: "outline" }))}
    >
      Log in
    </Link>
  )
  return { start, logIn }
}

function FileForm({ onStart }: { onStart: (job: ImportJob) => void }) {
  const { start, logIn } = useStart(onStart)
  const { errors, failure, pending, formProps } = useForm<"file">({
    validate: ({ file }) =>
      (file as unknown as File).size > 0
        ? {}
        : { file: "Choose the file you downloaded from stat.ink." },
    submit: ({ file }) => start(startFileImport(file as unknown as File)),
  })

  return (
    <Form {...formProps} className="mt-4">
      <FieldGroup>
        <TextField
          name="file"
          label="Export file"
          type="file"
          accept=".gz,.json,.jsonl,application/gzip,application/json"
          error={errors.file}
        />
        <FormFailure>{failure}</FormFailure>
        <div className="flex gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Uploading…" : "Import battles"}
          </Button>
          {logIn}
        </div>
      </FieldGroup>
    </Form>
  )
}

function TokenForm({
  game,
  onStart,
}: {
  game: GameSlug
  onStart: (job: ImportJob) => void
}) {
  // For Splatoon 2, stat.ink knows whose battles to send by the token.
  const needsName = game !== "splatoon-2"
  const { start, logIn } = useStart(onStart)
  const { errors, failure, pending, formProps } = useForm<
    "screenName" | "token"
  >({
    validate: (values) =>
      check(values, {
        ...(needsName && {
          screenName: required("Enter your stat.ink screen name."),
        }),
        token: required("Paste your stat.ink API token."),
      }),
    submit: ({ screenName, token }) =>
      start(
        startTokenImport(
          needsName
            ? {
                game: "splatoon-3",
                screenName: screenName.trim(),
                token: token.trim(),
              }
            : { game: "splatoon-2", token: token.trim() }
        )
      ),
  })

  return (
    <Form {...formProps} className="mt-4">
      <FieldGroup>
        {needsName && (
          <TextField
            name="screenName"
            label="stat.ink screen name"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            error={errors.screenName}
          />
        )}
        <TextField
          name="token"
          label="stat.ink API token"
          type="password"
          autoComplete="off"
          hint={
            needsName
              ? "This can take a few minutes. A file is faster if you have thousands of battles."
              : "This can take a few minutes if you have thousands of battles."
          }
          error={errors.token}
        />
        <FormFailure>{failure}</FormFailure>
        <div className="flex gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Starting…" : "Import battles"}
          </Button>
          {logIn}
        </div>
      </FieldGroup>
    </Form>
  )
}
