import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { Overview } from "@/components/admin/overview";

// The template of the layout next to it only counts for the pages below.
export const metadata: Metadata = {
  title: { absolute: "Overview · Inklog admin" },
};

export default function Page() {
  return (
    <AdminPage
      title="Overview"
      description="How Inklog is doing, and what’s waiting for you."
    >
      <Overview />
    </AdminPage>
  );
}
