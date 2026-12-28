import { request } from "@/lib/api"

/** One import from stat.ink, as the server reports it. */
export type ImportJob = {
  id: string
  source: "file" | "api"
  status: "queued" | "running" | "done" | "failed"
  imported: number
  /** Battles that were already on Inklog. */
  skipped: number
  invalid: number
  error: string | null
  createdAt: string
}

export const isActive = (job: ImportJob) =>
  job.status === "queued" || job.status === "running"

/** Sends the file as it is. The server unzips it. */
export const startFileImport = (file: File) =>
  request<ImportJob>("POST", "v1/imports/statink/file", file)

export const startTokenImport = (
  input:
    | { game: "splatoon-2"; token: string }
    | { game: "splatoon-3"; screenName: string; token: string }
) => request<ImportJob>("POST", "v1/imports/statink/api", input)

export const getImport = (id: string) =>
  request<ImportJob>("GET", `v1/imports/${id}`)

export const importsPath = "v1/imports"
