import type { Metadata } from "next";

import { NotFoundMessage } from "@/components/not-found-message";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Page not found" };

/** For addresses that match no page, which render outside the site layout. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <NotFoundMessage />
      <SiteFooter />
    </>
  );
}
