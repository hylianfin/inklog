import type { Metadata } from "next";

import { AdminPage } from "@/components/admin/admin-page";
import { ReportDetails } from "@/components/admin/report-details";

export const metadata: Metadata = { title: "Report" };

type Props = PageProps<"/admin/reports/[id]">;

export default function Page({ params }: Props) {
  return (
    <AdminPage
      title="Report"
      back={{ label: "Reports", href: "/admin/reports" }}
    >
      <Content params={params} />
    </AdminPage>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const { id } = await params;
  return <ReportDetails id={id} />;
}
