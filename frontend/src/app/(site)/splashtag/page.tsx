import type { Metadata } from "next";
import { Suspense } from "react";

import { Loading } from "@/components/page-states";
import { PlayerMain } from "@/components/player/player-main";
import { SeenPlayerPage } from "@/components/player/seen-player";

export const metadata: Metadata = {
  title: "Player",
  // These players didn't sign up, so search engines aren't shown their pages.
  robots: { index: false },
};

export default function SplashtagPage() {
  return (
    <PlayerMain>
      <Suspense fallback={<Loading className="h-120" />}>
        <SeenPlayerPage />
      </Suspense>
    </PlayerMain>
  );
}
