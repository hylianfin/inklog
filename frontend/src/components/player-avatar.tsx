import { cn } from "cn"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

const tones = [
  "bg-win text-win-foreground",
  "bg-primary text-primary-foreground",
  "bg-foreground text-win",
  "bg-accent text-accent-foreground",
]

/** A rounded-square avatar. Set its size and corners with a class. */
export function PlayerAvatar({
  name,
  src,
  alt = "",
  className,
  initialClassName,
}: {
  name: string
  src?: string
  alt?: string
  className?: string
  /** For the letter shown without a picture, such as its size. */
  initialClassName?: string
}) {
  // The same name always gets the same colour.
  const tone = tones[[...name].reduce((sum, c) => sum + c.charCodeAt(0), 0) % 4]

  return (
    <Avatar
      className={cn(
        "size-11 overflow-hidden rounded-lg after:hidden",
        src && "bg-[#111]",
        className
      )}
    >
      {src && <AvatarImage src={src} alt={alt} className="rounded-none" />}
      <AvatarFallback
        delay={src ? 600 : undefined}
        aria-hidden="true"
        className={cn(
          "rounded-none text-lg font-bold",
          src ? "bg-transparent text-white" : tone,
          initialClassName
        )}
      >
        {name[0]}
      </AvatarFallback>
    </Avatar>
  )
}
