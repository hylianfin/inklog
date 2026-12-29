import { cn } from "cn"

/** What people should know before they download the app. */
export function RiskNote({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "mx-auto max-w-140 text-center text-sm leading-[1.6] text-balance text-muted-foreground",
        className
      )}
    >
      Inklog is a fan-made app and isn’t supported by Nintendo. You use it at
      your own risk, and we aren’t responsible if Nintendo suspends or bans your
      account. If you’re not sure how to use it, please don’t.
    </p>
  )
}
