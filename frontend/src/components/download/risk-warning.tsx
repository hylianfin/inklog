import { cn } from "cn"
import { TriangleAlertIcon } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

/** What people have to know before they download the app. */
export function RiskWarning({ className }: { className?: string }) {
  return (
    <Alert
      // It's there from the start, so screen readers needn't interrupt.
      role="note"
      className={cn("border-2 border-destructive text-left", className)}
    >
      <TriangleAlertIcon aria-hidden="true" className="text-destructive" />
      <AlertTitle className="text-destructive">
        Use this app at your own risk
      </AlertTitle>
      <AlertDescription className="text-foreground">
        It’s unofficial, and Nintendo doesn’t support it. Nintendo could suspend
        or ban your account for using it, and we aren’t responsible if that
        happens. If you don’t know how to use it, don’t use it.
      </AlertDescription>
    </Alert>
  )
}
