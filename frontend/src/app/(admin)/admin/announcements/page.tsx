import type { Metadata } from "next";
import Link from "next/link";
import { PlusIcon } from "lucide-react";

import { AdminPage } from "@/components/admin/admin-page";
import { Announcements } from "@/components/admin/announcements";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Announcements" };

export default function Page() {
  return (
    <AdminPage
      title="Announcements"
      description="News for the front page. Everyone sees it, also without an account."
      action={
        <Link href="/admin/announcements/new" className={buttonVariants()}>
          <PlusIcon />
          New announcement
        </Link>
      }
    >
      <Announcements />
    </AdminPage>
  );
}
