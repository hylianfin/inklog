import Link from "next/link"

const linkStyles =
  "font-semibold text-primary underline-offset-4 hover:underline"

/** What making an account means, ending in links to both documents. */
export function AgreementNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-5 text-sm text-muted-foreground">
      {children} our{" "}
      <Link href="/terms" className={linkStyles}>
        terms
      </Link>
      . The{" "}
      <Link href="/privacy" className={linkStyles}>
        privacy policy
      </Link>{" "}
      says what we keep about you.
    </p>
  )
}
