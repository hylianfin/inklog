import type { Metadata } from "next";

import { PageMain } from "@/components/page-main";
import { MyShifts } from "@/components/salmon-run/shift-browser";

export const metadata: Metadata = { title: "Salmon Run" };

export default function SalmonRunPage() {
  return (
    <PageMain title="Salmon Run">
      <MyShifts />
    </PageMain>
  );
}
