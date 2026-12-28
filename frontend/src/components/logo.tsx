import Image from "next/image"
import { cn } from "cn"

/** The Inklog wordmark. Set the height with a class; the width follows. */
export function Logo({
  onDark = false,
  className,
}: {
  onDark?: boolean
  className?: string
}) {
  return (
    <Image
      src={onDark ? "/inklog-logo-dark.svg" : "/inklog-logo.svg"}
      alt="Inklog"
      width={779}
      height={258}
      loading="eager"
      className={cn("block w-auto", className)}
    />
  )
}
