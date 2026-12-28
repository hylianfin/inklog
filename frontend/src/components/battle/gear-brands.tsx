"use client"

import * as React from "react"

const Brands = React.createContext<Record<string, string>>({})

/** The brand of every piece of gear, by its name. */
export const GearBrands = Brands.Provider

export const useBrand = (gear?: string) => {
  const brands = React.useContext(Brands)
  return gear ? brands[gear] : undefined
}
