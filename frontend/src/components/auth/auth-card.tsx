import Image from "next/image"

import { Card, CardContent } from "@/components/ui/card"
// Imported, so that its address changes when the picture does.
import banner from "../../../public/images/player-banner.webp"

/** The banner and overlapping avatar of a player page, with the app icon. */
export function AuthCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: React.ReactNode
}) {
  return (
    <Card className="pt-0 pb-6 [--card-spacing:--spacing(5)] md:pt-0 md:pb-8 md:[--card-spacing:--spacing(8)]">
      <Image
        src={banner}
        alt=""
        sizes="480px"
        loading="eager"
        fetchPriority="high"
        className="h-28 w-full rounded-none! object-cover object-top-right md:h-32"
      />
      <CardContent>
        <Image
          src="/icon.svg"
          alt=""
          width={72}
          height={72}
          loading="eager"
          className="relative -mt-10 size-18 rounded-[21px] ring-5 ring-card"
        />
        <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.03em]">
          {title}
        </h1>
        <p className="mt-1 mb-6 text-muted-foreground">{description}</p>
        {children}
      </CardContent>
    </Card>
  )
}
