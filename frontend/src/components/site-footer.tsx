import Link from "next/link"

import { InkDrips, InkSplat } from "@/components/ink"
import { Logo } from "@/components/logo"
import { battleLinks, games } from "@/lib/games"
import { legalLinks } from "@/lib/legal"
import { mentions, myStats, navItems } from "@/lib/nav"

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
]

export function SiteFooter() {
  return (
    <footer className="relative isolate mt-12 overflow-hidden bg-foreground text-white [&_a:focus-visible]:outline-win">
      <InkDrips className="-z-10 text-win" />
      <InkSplat
        turn={20}
        // Faded as a whole: a see-through colour would show its overlaps.
        className="absolute -right-24 -bottom-36 -z-10 size-90 text-primary opacity-60"
      />

      {/* Phones keep room for the "Log a battle" bar at the bottom. */}
      <div className="mx-auto max-w-307 px-4 pt-28 pb-28 md:px-6 md:pb-8">
        <div className="grid gap-x-8 gap-y-10 lg:grid-cols-[1.3fr_2fr]">
          <div>
            <Link href="/" className="inline-block">
              <Logo onDark className="h-14 md:h-16" />
            </Link>
            <p className="mt-4 max-w-70 text-lg text-balance text-white/80">
              Every battle you play, and what it says about how you play.
            </p>
          </div>

          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3"
          >
            {groups.map((group) => (
              <div key={group.title}>
                <h2 className="font-bold">{group.title}</h2>
                <ul className="mt-2">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="inline-block py-1.5 text-white/75 transition-colors hover:text-win"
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

        <section
          aria-labelledby="legal-note"
          className="mt-12 border-t border-white/15 pt-7"
        >
          <h2 id="legal-note" className="sr-only">
            Legal note
          </h2>
          <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
            <LegalNote title="Fan project">
              Inklog is made by fans, for fans. It is not affiliated with,
              sponsored by or endorsed by Nintendo.
            </LegalNote>
            <LegalNote title="© Nintendo">
              Splatoon, Salmon Run and all related names, characters and images
              are trademarks and copyrights of Nintendo. Inklog’s license does
              not cover them.
            </LegalNote>
            <LegalNote title="GPL license">
              Inklog’s own code is free software under the{" "}
              <a
                href="https://www.gnu.org/licenses/gpl-3.0.html"
                className="font-semibold text-win underline underline-offset-2"
              >
                GNU General Public License
              </a>
              , version 3 or later. It comes with no warranty.
            </LegalNote>
            {/* Their license asks for this credit. */}
            <LegalNote title="Icons">
              The pixel icons are by{" "}
              <a
                href="https://github.com/hacceuee/s3-pixel-icons"
                className="font-semibold text-win underline underline-offset-2"
              >
                hacceuee
              </a>
              , under{" "}
              <a
                href="https://creativecommons.org/licenses/by-nc/4.0/"
                className="font-semibold text-win underline underline-offset-2"
              >
                CC BY-NC 4.0
              </a>
              , and not covered by Inklog’s license.
            </LegalNote>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 text-sm text-white/75">
            <p className="py-1.5">© 2026 Inklog contributors</p>
            {legalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="py-1.5 font-semibold text-white transition-colors hover:text-win"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </footer>
  )
}

function LegalNote({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <p className="text-sm leading-[1.6] text-white/75">
      <strong className="block text-white">{title}</strong>
      {children}
    </p>
  )
}
