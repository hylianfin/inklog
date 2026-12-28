"use client"

import * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { InfoIcon } from "lucide-react"

import { AgeForm } from "@/components/auth/age-form"
import { DiscordButton } from "@/components/auth/discord-button"
import { SignupForm } from "@/components/auth/signup-form"
import { AgreementNote } from "@/components/legal/agreement-note"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { buttonVariants } from "@/components/ui/button"
import { FieldSeparator } from "@/components/ui/field"
import { useApi } from "@/hooks/use-api"
import type { SiteSettings } from "@/lib/api"

/** Asks for an age before anything else, so that children give nothing away. */
export function SignupSteps() {
  const [allowed, setAllowed] = React.useState<boolean>()
  const { data: site } = useApi<SiteSettings>("v1/site")

  if (site?.signUpsPaused) {
    return (
      <>
        <p>
          New accounts are paused for now, so please try again later. You can
          still look at public battles and players without one.
        </p>
        <Link href="/" className={buttonVariants({ className: "mt-5" })}>
          See public battles
        </Link>
      </>
    )
  }

  if (allowed === false) {
    return (
      <>
        <p>
          Sorry, Inklog can’t make you an account. You can still look at public
          battles and players without one.
        </p>
        <Link href="/" className={buttonVariants({ className: "mt-5" })}>
          See public battles
        </Link>
      </>
    )
  }

  return (
    <>
      <React.Suspense>
        <FromDiscord />
      </React.Suspense>
      {allowed ? (
        <>
          <DiscordButton />
          <FieldSeparator className="my-4">or</FieldSeparator>
          <SignupForm />
          <AgreementNote>
            By signing up, with Discord or by email, you agree to
          </AgreementNote>
        </>
      ) : (
        <AgeForm onAnswer={setAllowed} />
      )}
    </>
  )
}

/** For someone who tried to log in with a Discord account that's new here. */
function FromDiscord() {
  if (useSearchParams().get("from") !== "discord") return null
  return (
    <Alert variant="notice" className="mb-5">
      <InfoIcon />
      <AlertDescription>
        That Discord account isn’t on Inklog yet. You can sign up with it here.
      </AlertDescription>
    </Alert>
  )
}
