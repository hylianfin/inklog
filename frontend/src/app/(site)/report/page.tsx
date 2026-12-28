import type { Metadata } from "next";
import { Suspense } from "react";

import { PageMain } from "@/components/page-main";
import { Loading } from "@/components/page-states";
import { ReportForm } from "@/components/report/report-form";

export const metadata: Metadata = {
  title: "Report something",
  robots: { index: false },
};

export default function ReportPage() {
  return (
    <PageMain
      title="Report something"
      description="For anything on Inklog that shouldn’t be there, or to be removed from it. You don’t need an account."
    >
      <Suspense fallback={<Loading className="h-120 max-w-190" />}>
        <ReportForm />
      </Suspense>
    </PageMain>
  );
}
