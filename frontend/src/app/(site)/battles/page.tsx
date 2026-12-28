import type { Metadata } from "next";

import { MyBattles } from "@/components/battles/battle-browser";
import { PageMain } from "@/components/page-main";

export const metadata: Metadata = { title: "Battles" };

export default function BattlesPage() {
  return (
    <PageMain title="Battles">
      <MyBattles />
    </PageMain>
  );
}
