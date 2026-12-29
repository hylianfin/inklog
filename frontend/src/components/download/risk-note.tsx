import Link from "next/link"
import { cn } from "cn"

/** What people should know before they sign in with the app. */
export function RiskNote({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "mx-auto max-w-160 text-center text-sm leading-[1.6] text-pretty text-muted-foreground",
        className
      )}
    >
      <strong className="text-foreground">Before you sign in:</strong> Inklog
      gets your battles from Nintendo with help from{" "}
      <a href="https://github.com/samuelthomas2774/nxapi-znca-api">nxapi</a>, a
      non-Nintendo service. It never receives your password, and the app asks
      for your agreement first. Nintendo doesn’t support this, so you use it at
      your own risk, and we aren’t responsible for suspensions or bans. Not
      comfortable with that, or not sure how it works? You can{" "}
      <Link href="/battles/new">log battles by hand</Link> instead.
    </p>
  )
}
