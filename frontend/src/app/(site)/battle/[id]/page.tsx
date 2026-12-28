import type { Metadata } from "next";
import { Suspense } from "react";

import { GearBrands } from "@/components/battle/gear-brands";
import { BattleLoading, BattleView } from "@/components/battle/battle-view";
// Only here on the server: the list is long, and the page needs just the brands.
import gearList from "@/data/gear/splatoon-3.json";

export const metadata: Metadata = { title: "Battle" };

const brands: Record<string, { name: string }> = gearList.brands;
const brandOf = Object.fromEntries(
  gearList.gear.map((item) => [
    item.name,
    brands[item.brand]?.name ?? item.brand,
  ]),
);

type Props = PageProps<"/battle/[id]">;

export default function BattlePage({ params }: Props) {
  return (
    <main className="mx-auto grid w-full max-w-307 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-3 px-4 pt-4 md:gap-4 md:px-6 md:pt-6">
      <Suspense fallback={<BattleLoading />}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const { id } = await params;
  return (
    <GearBrands value={brandOf}>
      <BattleView id={id} />
    </GearBrands>
  );
}
