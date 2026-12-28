import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { AllImports } from "@/components/admin/all-imports";

export const metadata: Metadata = { title: "Imports" };

export default function Page() {
  return (
    <AdminPage
      title="Imports"
      description="The latest imports from stat.ink, of everyone."
    >
      <AllImports />
    </AdminPage>
  );
}
