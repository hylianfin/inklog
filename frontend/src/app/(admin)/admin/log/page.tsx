import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { AuditLog } from "@/components/admin/audit-log";

export const metadata: Metadata = { title: "Activity log" };

export default function Page() {
  return (
    <AdminPage
      title="Activity log"
      description="Logins, changes to accounts and what admins did, for 90 days."
    >
      <AuditLog />
    </AdminPage>
  );
}
