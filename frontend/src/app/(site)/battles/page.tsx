import type { Metadata } from "next";

import { MyBattles } from "@/components/battles/battle-browser";
import { ImportGuide } from "@/components/import/import-guide";
import { PageMain } from "@/components/page-main";

export const metadata: Metadata = { title: "Battles" };

export default function BattlesPage() {
  return (
    <PageMain title="Battles">
      <ImportGuide variant="outline" className="w-fit" />
      <MyBattles />
    </PageMain>
  );
}
