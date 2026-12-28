import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { PublicBattles } from "@/components/admin/public-battles";

export const metadata: Metadata = { title: "Battles" };

export default function Page() {
  return (
    <AdminPage
      title="Battles"
      description="Public battles, to take away what shouldn’t be there."
    >
      <PublicBattles />
    </AdminPage>
  );
}
