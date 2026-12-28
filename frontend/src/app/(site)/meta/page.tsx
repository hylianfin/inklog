import type { Metadata } from "next";

import { WeaponRanking } from "@/components/meta/weapon-ranking";
import { PageMain } from "@/components/page-main";

export const metadata: Metadata = { title: "Meta" };

export default function MetaPage() {
  return (
    <PageMain
      title="Meta"
      description="Every weapon met in battles on Inklog in the last 30 days."
    >
      <WeaponRanking />
    </PageMain>
  );
}
