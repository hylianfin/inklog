import Link from "next/link";

import { Logo } from "@/components/logo";
import { SiteNotice } from "@/components/site-notice";
import { legalLinks } from "@/lib/legal";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteNotice />
      <header className="flex justify-center px-4 py-2 md:px-6 md:py-3">
        <Link href="/">
          <Logo className="h-9 md:h-10" />
        </Link>
      </header>
      <main className="mx-auto w-full max-w-120 flex-1 px-4 pt-4 md:pt-8">
        {children}
      </main>
      <footer className="mx-auto w-full max-w-120 px-4 py-8 text-sm text-muted-foreground">
        <p>
          Inklog is made by fans, for fans. It is not affiliated with, sponsored
          by or endorsed by Nintendo.
        </p>
        <p className="mt-2 flex gap-5">
          {legalLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="py-1 font-semibold text-primary underline-offset-4 hover:underline"
            >
              {link.label}
            </Link>
          ))}
        </p>
      </footer>
    </>
  );
}
