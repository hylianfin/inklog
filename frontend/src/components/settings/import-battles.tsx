"use client"

import { ImportGuide } from "@/components/import/import-guide"
import {
  type ImportJob,
  importsPath,
  isActive,
} from "@/components/import/import-api"
import { useApi } from "@/hooks/use-api"
import { count } from "@/lib/battles"
import { dayName } from "@/lib/dates"

export function ImportBattles() {
  const { data: jobs } = useApi<ImportJob[]>(importsPath)

  return (
    <div className="grid gap-5">
      <ImportGuide className="w-fit" />
      {jobs && jobs.length > 0 && (
        <div className="border-t pt-5">
          <h3 className="font-bold">Past imports</h3>
          <ul className="mt-2">
            {jobs.map((job) => (
              <li
                key={job.id}
                className="flex flex-wrap items-baseline justify-between gap-x-4 py-2 not-first:border-t"
              >
                <p className="min-w-0 flex-[1_1_300px]">
                  <strong>
                    {count(job.imported, "battle", "battles")} added
                  </strong>
                  <span className="text-muted-foreground">
                    {details(job)}
                  </span>
                </p>
                <p className="text-sm text-muted-foreground">
                  {job.source === "file" ? "File" : "Token"},{" "}
                  {dayName(job.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function details(job: ImportJob) {
  const parts = [
    `, ${job.skipped.toLocaleString("en-US")} already here`,
    job.invalid > 0 && `, ${job.invalid} couldn’t be read`,
    isActive(job) && ". Still going.",
    job.status === "failed" && `. ${job.error}`,
  ]
  return parts.filter(Boolean).join("")
}
