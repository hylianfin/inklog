import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { Reports } from "@/components/admin/reports";

export const metadata: Metadata = { title: "Reports" };

export default function Page() {
  return (
    <AdminPage
      title="Reports"
      description="What visitors sent with the report form."
    >
      <Reports />
    </AdminPage>
  );
}
