import { cn } from "cn"

/** A golden egg of Salmon Run, next to how many there were. */
export function GoldenEgg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 24"
      aria-hidden="true"
      className={cn("size-5 flex-none", className)}
    >
      <path
        d="M10 1C14.6 1 18.5 8.2 18.5 14A8.5 8.8 0 0 1 1.5 14C1.5 8.2 5.4 1 10 1Z"
        fill="#ffc62e"
        stroke="#8a4b00"
        strokeWidth="1.6"
      />
      <path
        d="M6.2 13.6C6 10.4 7.4 7 9.2 5.4"
        fill="none"
        stroke="#fff6d2"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}
