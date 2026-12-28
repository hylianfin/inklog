import { cn } from "cn"

import { GameIcon } from "@/components/game-icon"
import { Card, CardContent, CardTitle } from "@/components/ui/card"
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress"
import type { Breakdown } from "@/lib/api"
import { count } from "@/lib/battles"

const SHOWN = 5

// 60.3 shows as "60.3%" and 59 as "59%".
const percent = {
  style: "unit",
  unit: "percent",
  maximumFractionDigits: 1,
} as const

/** The weapons someone uses most. */
export function WeaponsCard({
  weapons,
  className,
}: {
  weapons: Breakdown[]
  className?: string
}) {
  if (weapons.length === 0) return null

  return (
    <Card className={cn("md:pb-6.5", className)}>
      <CardContent>
        <CardTitle>Weapons</CardTitle>
        <ul className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-x-5 gap-y-5">
          {weapons.slice(0, SHOWN).map((weapon) => (
            <li key={weapon.key}>
              <GameIcon
                kind="weapons"
                name={weapon.key}
                className="mb-1.5 size-11"
              />
              <Progress
                value={weapon.winRate ?? 0}
                locale="en-US"
                format={percent}
                indicatorClassName={
                  (weapon.winRate ?? 0) >= 50 ? "bg-win" : undefined
                }
              >
                <ProgressLabel className="min-w-0 flex-1 truncate text-[0.9375rem]">
                  {weapon.name}
                </ProgressLabel>
                <ProgressValue className="text-[0.9375rem]" />
              </Progress>
              <p className="mt-1 text-sm text-muted-foreground">
                {count(weapon.battles, "battle", "battles")}
              </p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
