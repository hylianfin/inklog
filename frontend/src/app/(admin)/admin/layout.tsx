import type { Metadata, Viewport } from "next";

import { AdminShell } from "@/components/admin/admin-shell";
import { NotFoundMessage } from "@/components/not-found-message";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: { default: "Admin · Inklog", template: "%s · Inklog admin" },
  robots: { index: false },
};

export const viewport: Viewport = { themeColor: "#17151f" };

/** The admin area looks different from the site, so nobody mixes them up. */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <AdminShell
      notFound={
        <>
          <SiteHeader />
          <NotFoundMessage />
          <SiteFooter />
        </>
      }
    >
      {children}
    </AdminShell>
  );
}
