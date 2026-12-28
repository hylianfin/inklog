import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { NewAnnouncement } from "@/components/admin/announcement-form";

export const metadata: Metadata = { title: "New announcement" };

export default function Page() {
  return (
    <AdminPage
      title="New announcement"
      description="It goes to the top of the front page as soon as you publish it."
      back={{ label: "Announcements", href: "/admin/announcements" }}
    >
      <NewAnnouncement />
    </AdminPage>
  );
}
