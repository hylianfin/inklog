import type { Metadata } from "next";

import { PageMain } from "@/components/page-main";
import { PlayerBrowser } from "@/components/players/player-browser";

export const metadata: Metadata = { title: "Players" };

export default function PlayersPage() {
  return (
    <PageMain
      title="Players"
      description="Search for anyone you’ve battled, even if they aren’t on Inklog."
    >
      <PlayerBrowser />
    </PageMain>
  );
}
