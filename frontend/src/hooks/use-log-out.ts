"use client"

import { useRouter } from "next/navigation"

import { useRefresh } from "@/hooks/use-api"
import { useRequest } from "@/hooks/use-request"
import { logOut } from "@/lib/api"

export function useLogOut() {
  const router = useRouter()
  const { startOver } = useRefresh()
  const { run } = useRequest()

  return () =>
    run(async () => {
      await logOut()
      await startOver()
      router.push("/login")
    })
}
