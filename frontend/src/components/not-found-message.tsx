import Link from "next/link"

import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

export function NotFoundMessage() {
  return (
    <main className="mx-auto w-full max-w-307 flex-1 px-4 pt-6 md:px-6 md:pt-8">
      <Card className="py-10 md:py-14">
        <CardContent>
          <p className="text-7xl font-extrabold tracking-[-0.05em] text-primary">
            404
          </p>
          <h1 className="mt-3 text-4xl font-extrabold tracking-[-0.03em]">
            This page doesn’t exist
          </h1>
          <p className="mt-1.5 mb-5 text-muted-foreground">
            The link may be old, or the address may have a typo.
          </p>
          <Link href="/" className={buttonVariants()}>
            Go to the home page
          </Link>
        </CardContent>
      </Card>
    </main>
  )
}
