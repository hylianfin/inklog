import { cn } from "cn"

/** The content column of a page that starts with a plain heading. */
export function PageMain({
  title,
  description,
  className,
  children,
}: {
  title: string
  description?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <main
      className={cn(
        "mx-auto grid w-full max-w-307 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 pt-6 md:px-6 md:pt-8",
        className
      )}
    >
      <div>
        <h1 className="text-4xl font-extrabold tracking-[-0.03em]">{title}</h1>
        {description && (
          <p className="mt-1 text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </main>
  )
}
