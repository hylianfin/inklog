import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  BattlesLoading,
  battlesTitle,
  GameBattles,
} from "@/components/battles/game-battles";
import { findCategory, findGame, games } from "@/lib/games";

type Props = PageProps<"/battles/[game]/[category]">;

export function generateStaticParams() {
  return games.flatMap((game) =>
    game.categories.map((category) => ({
      game: game.slug,
      category: category.slug,
    })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slugs = await params;
  const game = findGame(slugs.game);
  const category = findCategory(slugs.game, slugs.category);
  return game && category ? { title: battlesTitle(game, category) } : {};
}

export default function CategoryPage({ params }: Props) {
  return (
    <Suspense fallback={<BattlesLoading />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const slugs = await params;
  const game = findGame(slugs.game);
  const category = findCategory(slugs.game, slugs.category);
  if (!game || !category) notFound();

  return <GameBattles game={game} category={category} />;
}
