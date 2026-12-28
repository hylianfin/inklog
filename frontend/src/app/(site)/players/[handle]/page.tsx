import type { Metadata } from "next";
import { Suspense } from "react";

import { Loading } from "@/components/page-states";
import { PlayerMain } from "@/components/player/player-main";
import { PlayerStats } from "@/components/player/player-overview";

export const metadata: Metadata = { title: "Player" };

type Props = PageProps<"/players/[handle]">;

export default function PlayerPage({ params }: Props) {
  return (
    <PlayerMain>
      <Suspense fallback={<Loading className="h-120" />}>
        <Content params={params} />
      </Suspense>
    </PlayerMain>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const { handle } = await params;
  return <PlayerStats handle={decodeURIComponent(handle)} />;
}
