import { cn } from "cn"

import { ResultBadge } from "@/components/result-badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card"
import { salmonRun } from "@/lib/demo-data"

export function SalmonRunCard({ className }: { className?: string }) {
  return (
    <Card
      className={cn(
        "pb-2 [--card-spacing:--spacing(4)] md:pb-2 md:[--card-spacing:--spacing(6)]",
        className
      )}
    >
      <CardContent>
        <CardTitle>Salmon Run</CardTitle>
        <CardDescription className="mt-0.5 mb-3">
          {salmonRun.shifts} shifts, {salmonRun.clearRate} cleared
        </CardDescription>
        <ul>
          {salmonRun.recent.map((shift) => (
            <li
              key={shift.stage}
              className="flex items-center gap-3.5 border-t py-[11px]"
            >
              <ResultBadge
                win={shift.lostOnWave === null}
                labels={["Clear", "Fail"]}
              />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{shift.stage}</p>
                <p className="text-sm text-muted-foreground">
                  Hazard {shift.hazard}%
                  {shift.lostOnWave !== null &&
                    `, lost on wave\u00a0${shift.lostOnWave}`}
                </p>
              </div>
              <div className="text-right">
                <p className="text-lg leading-[1.2] font-bold">
                  {shift.goldenEggs}
                </p>
                <p className="text-xs text-muted-foreground">golden eggs</p>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
