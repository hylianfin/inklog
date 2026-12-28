import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { admin } from "@/lib/nav";

export const metadata: Metadata = {
  title: admin.label,
  robots: { index: false },
};

export default function Page() {
  return <AdminPage />;
}
