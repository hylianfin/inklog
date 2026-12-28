/**
 * The column of a player's page. Its cards sit right on it, without a title. On
 * phones the banner, which is a section, touches the header.
 */
export function PlayerMain({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-307 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-3 px-4 pt-3 max-md:has-[>section:first-child]:pt-0 md:gap-4 md:px-6 md:pt-5">
      {children}
    </main>
  )
}
