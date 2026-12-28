import type { Metadata } from "next";
import { Suspense } from "react";

import { PageMain } from "@/components/page-main";
import { Loading } from "@/components/page-states";
import { DetailedStats } from "@/components/stats/detailed-stats";

export const metadata: Metadata = { title: "Detailed stats" };

type Props = PageProps<"/players/[handle]/stats">;

export default function DetailedStatsPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <PageMain title="Detailed stats">
          <Loading className="h-120" />
        </PageMain>
      }
    >
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const handle = decodeURIComponent((await params).handle);
  return (
    <PageMain title="Detailed stats" description={`@${handle}`}>
      <DetailedStats handle={handle} />
    </PageMain>
  );
}
