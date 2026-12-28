import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { HiddenPlayers } from "@/components/admin/hidden-players";

export const metadata: Metadata = { title: "Hidden players" };

export default function Page() {
  return (
    <AdminPage
      title="Hidden players"
      description="People without an account who asked not to be found."
    >
      <HiddenPlayers />
    </AdminPage>
  );
}
