/**
 * The facts that the terms and the privacy page depend on. While one of them is
 * missing, the terms say that they're a draft.
 */
export const legal: {
  /** The law wants a person or an organisation here, not just a group's name. */
  operator: string
  /** True once `operator` is one. */
  operatorIsNamed: boolean
  /** Shown to everyone. People need it to ask for their data to be removed. */
  contactEmail: string | null
  /** Where the operator is based, such as "Ireland": whose law applies. */
  country: string | null
  /** Change it whenever the text of either page changes. */
  updated: string
  /** The server checks it, in the backend's src/auth/age-check.ts. */
  minimumAge: number
} = {
  operator: "Inklog contributors",
  operatorIsNamed: false,
  contactEmail: null,
  country: null,
  updated: "27 December 2026",
  minimumAge: 13,
}

export const legalLinks = [
  { label: "Terms", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
  { label: "Report content", href: "/report" },
] as const
