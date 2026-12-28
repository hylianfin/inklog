import type { Metadata } from "next";

import { LogBattleForm } from "@/components/battles/log-battle-form";
import { PageMain } from "@/components/page-main";

export const metadata: Metadata = { title: "Log a battle" };

export default function LogBattlePage() {
  return (
    <PageMain
      title="Log a battle"
      description="A replay code is enough. You can add the rest later."
    >
      <LogBattleForm />
    </PageMain>
  );
}
