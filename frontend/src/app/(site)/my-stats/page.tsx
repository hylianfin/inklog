import type { Metadata } from "next";

import { PlayerMain } from "@/components/player/player-main";
import { MyStats } from "@/components/player/player-overview";

export const metadata: Metadata = { title: "My stats" };

export default function MyStatsPage() {
  return (
    <PlayerMain>
      <MyStats />
    </PlayerMain>
  );
}
