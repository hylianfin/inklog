import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { SiteControls } from "@/components/admin/site-controls";

export const metadata: Metadata = { title: "Site settings" };

export default function Page() {
  return (
    <AdminPage
      title="Site settings"
      description="What changes Inklog for everyone at once."
    >
      <SiteControls />
    </AdminPage>
  );
}
