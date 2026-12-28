import Image from "next/image"

import { HeroLink } from "@/components/home/hero-link"
// Imported, so that its address changes when the picture does.
import ink from "../../../public/images/home-hero.webp"

export function HomeHero() {
  return (
    <section className="relative isolate -mx-4 overflow-hidden bg-[#0b0b0c] px-6 py-14 text-center text-white md:mx-0 md:rounded-xl md:py-20">
      <Image
        src={ink}
        alt=""
        fill
        sizes="(min-width: 1228px) 1180px, 100vw"
        loading="eager"
        fetchPriority="high"
        className="-z-10 object-cover"
      />
      <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-balance lg:text-[3.25rem]">
        What everyone’s playing
      </h1>
      <p className="mx-auto mt-2 max-w-90 text-lg text-balance text-white/85">
        The latest public battles from Inklog players.
      </p>
      <HeroLink />
    </section>
  )
}
