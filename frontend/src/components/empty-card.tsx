import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card"

export function EmptyCard({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children?: React.ReactNode
}) {
  return (
    <Card className="py-10 md:py-10">
      <CardContent>
        <CardTitle>{title}</CardTitle>
        <CardDescription className="mt-1.5">{description}</CardDescription>
        {children && <div className="mt-4.5">{children}</div>}
      </CardContent>
    </Card>
  )
}
