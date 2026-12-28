import Link from "next/link"
import { cn } from "cn"
import { DownloadIcon } from "lucide-react"

import { GitHubIcon } from "@/components/github-icon"
import { Logo } from "@/components/logo"
import { buttonVariants } from "@/components/ui/button"
import { battleLinks, games } from "@/lib/games"
import { legalLinks } from "@/lib/legal"
import {
  download,
  github,
  mentions,
  myStats,
  navItems,
  uploaders,
} from "@/lib/nav"

const splatoon3 = games[games.length - 1]

const groups = [
  {
    title: "Explore",
    // Battles have a group of their own.
    links: navItems.filter(({ href }) => href !== "/battles"),
  },
  { title: `${splatoon3.name} battles`, links: battleLinks(splatoon3) },
  {
    title: "Your Inklog",
    links: [
      myStats,
      mentions,
      { label: "Log a battle", href: "/battles/new" },
      { label: "Import battles", href: "/settings#import" },
      { label: "Settings", href: "/settings" },
    ],
  },
  {
    title: "Project",
    links: [
      download,
      uploaders,
      { label: "Inklog on GitHub", href: github },
      { label: "Report a bug", href: `${github}/issues` },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="mt-12 overflow-hidden bg-primary bg-[radial-gradient(90%_75%_at_30%_110%,#3f0fa0,#3f0fa0a0_45%,#3f0fa000)] text-white [&_a:focus-visible]:outline-win">
      <div className="mx-auto max-w-307 px-4 pt-12 md:px-6 md:pt-14">
        <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[18.5rem_1fr]">
          <div>
            <p className="max-w-90 text-3xl font-bold tracking-[-0.02em] text-balance">
              Every battle you play, and what it says about how you play.
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5 lg:flex-col lg:items-start">
              <Link
                href={download.href}
                className={buttonVariants({ variant: "win", size: "lg" })}
              >
                <DownloadIcon className="size-5" />
                {download.label}
              </Link>
              <a
                href={github}
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "bg-white text-foreground hover:bg-white/85"
                )}
              >
                <GitHubIcon className="size-5.5" />
                Inklog on GitHub
              </a>
            </div>
          </div>

          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4"
          >
            {groups.map((group) => (
              <div key={group.title}>
                <h2 className="font-bold">{group.title}</h2>
                <ul className="mt-2">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="inline-block py-1.5 transition-colors hover:text-win"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <section aria-labelledby="legal-note" className="mt-10">
          <h2 id="legal-note" className="sr-only">
            Legal note
          </h2>
          {/* The icons' license asks for their credit. */}
          <p className="max-w-250 text-sm leading-[1.6] [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-2 [&_a]:hover:text-win">
            Inklog is made by fans, for fans. It is not affiliated with,
            sponsored by or endorsed by Nintendo. Splatoon, Salmon Run and all
            related names, characters and images are trademarks and copyrights
            of Nintendo. Inklog’s own code is free software under the{" "}
            <a href="https://www.gnu.org/licenses/gpl-3.0.html">GNU GPL</a>,
            version 3 or later, without warranty. That doesn’t cover what
            belongs to Nintendo, or the pixel icons, which are by{" "}
            <a href="https://github.com/hacceuee/s3-pixel-icons">hacceuee</a>{" "}
            under{" "}
            <a href="https://creativecommons.org/licenses/by-nc/4.0/">
              CC BY-NC 4.0
            </a>
            .
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 text-sm">
            <p className="py-1.5">© 2026 Inklog contributors</p>
            {legalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="py-1.5 font-semibold transition-colors hover:text-win"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </section>

        {/* As wide as it goes, and running off the page on larger screens.
            Phones keep room for the "Log a battle" bar below it. */}
        <Link
          href="/"
          className="mt-8 block max-md:pb-30 md:aspect-[779/182] md:overflow-hidden"
        >
          <Logo onDark className="h-auto w-full" />
        </Link>
      </div>
    </footer>
  )
}
