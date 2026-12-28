import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card"

export function SettingsSection({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <Card id={id} role="region" aria-labelledby={`${id}-title`} className="scroll-mt-4">
      <CardContent>
        <CardTitle id={`${id}-title`}>{title}</CardTitle>
        {description && (
          <CardDescription className="mt-0.5">{description}</CardDescription>
        )}
        <div className="mt-5">{children}</div>
      </CardContent>
    </Card>
  )
}
