import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { EditAnnouncement } from "@/components/admin/announcement-form";

export const metadata: Metadata = { title: "Edit announcement" };

type Props = PageProps<"/admin/announcements/[id]">;

export default function Page({ params }: Props) {
  return (
    <AdminPage
      title="Edit announcement"
      description="It keeps its date, so it stays in the same place."
      back={{ label: "Announcements", href: "/admin/announcements" }}
    >
      <Content params={params} />
    </AdminPage>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const { id } = await params;
  return <EditAnnouncement id={id} />;
}
