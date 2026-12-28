import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { Players } from "@/components/admin/players";

export const metadata: Metadata = { title: "Players" };

export default function Page() {
  return (
    <AdminPage
      title="Players"
      description="Everyone with an account, the newest first."
    >
      <Players />
    </AdminPage>
  );
}
