import type { Metadata } from "next";

import { Announcements } from "@/components/home/announcements";
import { HomeHero } from "@/components/home/home-hero";
import { PublicBattles } from "@/components/home/public-battles";
import { ActivePlayers, TopWeapons } from "@/components/home/side-cards";

export const metadata: Metadata = {
  title: { absolute: "Inklog: public Splatoon battles" },
};

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-307 flex-1 px-4 md:px-6 md:pt-5">
      <HomeHero />
      <Announcements />
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-4 md:mt-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <PublicBattles />
        <div className="grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-1">
          <TopWeapons />
          <ActivePlayers />
        </div>
      </div>
    </main>
  );
}
