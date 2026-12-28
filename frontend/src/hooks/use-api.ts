"use client"

import useSWR, { useSWRConfig } from "swr"

import { isLoggedOut, type Me, request } from "@/lib/api"

export const get = <T>(path: string) => request<T>("GET", path)

/** Loads something from the server. Components asking for the same share it. */
export const useApi = <T>(path: string | null) => useSWR<T>(path, get<T>)

/**
 * The player who's logged in: null when nobody is, and undefined until the
 * server has said which it is.
 */
export function useMe() {
  const { data, error, mutate } = useSWR<Me | null>("v1/players/me", (path: string) =>
    get<Me>(path).catch((reason) => {
      if (isLoggedOut(reason)) return null
      throw reason
    })
  )
  return { me: data, error, retry: () => mutate() }
}

export function useRefresh() {
  const { mutate } = useSWRConfig()
  return {
    /** Loads everything on the page again, after something changed. */
    refresh: () => mutate(() => true),
    /** Forgets everything first, for when someone logs in or out. */
    startOver: () => mutate(() => true, undefined, { revalidate: true }),
  }
}
