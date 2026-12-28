import Link from "next/link"
import { InfoIcon } from "lucide-react"

import { PageMain } from "@/components/page-main"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Card, CardContent } from "@/components/ui/card"
import { legal } from "@/lib/legal"

export type LegalSection = {
  id: string
  title: string
  content: React.ReactNode
}

/** A long text in sections, with a list of them beside it on wide screens. */
export function LegalPage({
  title,
  summary,
  sections,
}: {
  title: string
  summary: React.ReactNode
  sections: LegalSection[]
}) {
  return (
    <PageMain title={title} description={`Last updated ${legal.updated}.`}>
      <div className="grid items-start gap-x-10 lg:grid-cols-[220px_minmax(0,760px)]">
        <nav
          aria-label={title}
          className="sticky top-6 hidden gap-0.5 pt-3 lg:grid"
        >
          {sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="py-1.5 font-semibold text-muted-foreground transition-colors hover:text-primary"
            >
              {section.title}
            </a>
          ))}
        </nav>

        <div className="grid min-w-0 gap-3 md:gap-4">
          <DraftNotice />
          <div className="rounded-xl bg-accent px-5 py-5 text-accent-foreground md:px-7 [&_li]:mt-1.5 [&_ul]:list-disc [&_ul]:pl-5">
            <h2 className="text-xl font-bold tracking-[-0.01em]">In short</h2>
            {summary}
          </div>
          <Card className="md:py-7">
            <CardContent className="divide-y *:py-7 *:first:pt-0 *:last:pb-0">
              {sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  aria-labelledby={`${section.id}-title`}
                  className="scroll-mt-4 leading-[1.6] [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_h3]:mt-5 [&_h3]:font-bold [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5"
                >
                  <h2
                    id={`${section.id}-title`}
                    className="text-xl font-bold tracking-[-0.01em]"
                  >
                    {section.title}
                  </h2>
                  {section.content}
                </section>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </PageMain>
  )
}

function DraftNotice() {
  const missing = [
    !legal.operatorIsNamed && "the name of whoever runs Inklog",
    legal.contactEmail === null && "a contact address",
    legal.country === null && "the country whose law applies",
  ].filter((item) => typeof item === "string")
  if (missing.length === 0) return null

  return (
    <Alert role="note">
      <InfoIcon />
      <AlertTitle>This is a draft</AlertTitle>
      <AlertDescription>
        It still needs{" "}
        {new Intl.ListFormat("en-GB").format(missing)}.
      </AlertDescription>
    </Alert>
  )
}

/** How to reach whoever runs Inklog: by email, or through the form. */
export function ContactLine({ about }: { about: string }) {
  return (
    <p>
      {legal.contactEmail ? (
        <>
          {about}, write to{" "}
          <a href={`mailto:${legal.contactEmail}`}>{legal.contactEmail}</a>.
        </>
      ) : (
        <>
          {about}, <Link href="/report">fill in our form</Link>.
        </>
      )}
    </p>
  )
}
