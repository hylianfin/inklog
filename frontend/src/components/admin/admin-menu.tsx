"use client"

import Link from "next/link"
import { cn } from "cn"
import {
  ArrowLeftIcon,
  DownloadIcon,
  EyeOffIcon,
  FlagIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  MegaphoneIcon,
  SettingsIcon,
  SwordsIcon,
  UsersIcon,
} from "lucide-react"

import { Logo } from "@/components/logo"
import { PlayerAvatar } from "@/components/player-avatar"
import { WithPathname } from "@/components/with-pathname"
import { useApi } from "@/hooks/use-api"
import type { AdminOverview, Me } from "@/lib/api"
import { admin, isCurrent } from "@/lib/nav"

const groups = [
  {
    title: null,
    links: [{ label: "Overview", href: admin.href, Icon: LayoutDashboardIcon }],
  },
  {
    title: "People",
    links: [
      { label: "Players", href: "/admin/players", Icon: UsersIcon },
      { label: "Reports", href: "/admin/reports", Icon: FlagIcon },
      { label: "Hidden players", href: "/admin/hidden", Icon: EyeOffIcon },
    ],
  },
  {
    title: "Content",
    links: [
      {
        label: "Announcements",
        href: "/admin/announcements",
        Icon: MegaphoneIcon,
      },
      { label: "Battles", href: "/admin/battles", Icon: SwordsIcon },
      { label: "Imports", href: "/admin/imports", Icon: DownloadIcon },
    ],
  },
  {
    title: "Site",
    links: [
      { label: "Activity log", href: "/admin/log", Icon: HistoryIcon },
      { label: "Site settings", href: "/admin/site", Icon: SettingsIcon },
    ],
  },
]

/** The overview is above all the others, so it only counts for itself. */
const isHere = (href: string, pathname: string) =>
  href === admin.href ? pathname === href : isCurrent(href, pathname)

const linkStyles =
  "flex items-center gap-3 rounded-lg px-3 py-2.5 font-semibold text-white/75 transition-colors hover:bg-white/10 hover:text-white aria-[current=page]:bg-primary aria-[current=page]:text-white"

export function AdminLogo({
  className,
  onClick,
}: {
  className?: string
  onClick?: () => void
}) {
  return (
    <Link
      href={admin.href}
      onClick={onClick}
      className={cn("flex w-fit items-end gap-2.5", className)}
    >
      <Logo onDark className="h-9" />
      <span className="pb-1 text-sm font-semibold text-white/75">Admin</span>
    </Link>
  )
}

export function AdminMenu({
  me,
  onNavigate,
}: {
  me: Me
  onNavigate?: () => void
}) {
  const { data } = useApi<AdminOverview>("v1/admin/overview")

  return (
    <div className="flex min-h-full flex-col px-3 pt-5 pb-4 text-white [&_a:focus-visible]:outline-win">
      <AdminLogo onClick={onNavigate} className="mx-3 mb-4" />
      <nav aria-label="Admin" className="grid gap-4">
        <WithPathname>
          {(pathname) =>
            groups.map(({ title, links }) => (
              <div key={title}>
                {title && (
                  <p
                    aria-hidden="true"
                    className="px-3 pb-1 text-sm text-white/60"
                  >
                    {title}
                  </p>
                )}
                <ul aria-label={title ?? undefined} className="grid gap-0.5">
                  {links.map(({ label, href, Icon }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={onNavigate}
                        aria-current={
                          isHere(href, pathname) ? "page" : undefined
                        }
                        className={linkStyles}
                      >
                        <Icon aria-hidden="true" className="size-4.5" />
                        {label}
                        {href === "/admin/reports" && !!data?.openReports && (
                          <span className="ml-auto min-w-6 rounded-full bg-win px-1.5 py-px text-center text-sm font-bold text-win-foreground tabular-nums">
                            {data.openReports}
                            <span className="sr-only"> open</span>
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))
          }
        </WithPathname>
      </nav>
      <div className="mt-auto pt-6">
        <Link href="/" className={linkStyles}>
          <ArrowLeftIcon aria-hidden="true" className="size-4.5" />
          Back to Inklog
        </Link>
        <div className="mt-2 flex items-center gap-3 border-t border-white/15 px-3 pt-4">
          <PlayerAvatar
            name={me.displayName}
            src={me.avatarUrl ?? undefined}
            className="size-9"
            initialClassName="text-base"
          />
          <p className="min-w-0 leading-tight">
            <span className="block truncate font-semibold">
              {me.displayName}
            </span>
            <span className="block truncate text-sm text-white/60">
              @{me.handle}
            </span>
          </p>
        </div>
      </div>
    </div>
  )
}
