"use client"

import { SWRConfig } from "swr"

import { ApiError } from "@/lib/api"

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig
      value={{
        revalidateOnFocus: false,
        // The server means it when it refuses. Only try again if it broke.
        shouldRetryOnError: (error) =>
          !(error instanceof ApiError) || error.status === 0 || error.status >= 500,
        errorRetryCount: 3,
      }}
    >
      {children}
    </SWRConfig>
  )
}
