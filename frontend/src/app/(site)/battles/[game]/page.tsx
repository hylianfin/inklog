import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  BattlesLoading,
  battlesTitle,
  GameBattles,
} from "@/components/battles/game-battles";
import { findGame, games } from "@/lib/games";

type Props = PageProps<"/battles/[game]">;

export function generateStaticParams() {
  return games.map((game) => ({ game: game.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const game = findGame((await params).game);
  return game ? { title: battlesTitle(game) } : {};
}

export default function GamePage({ params }: Props) {
  return (
    <Suspense fallback={<BattlesLoading />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const game = findGame((await params).game);
  if (!game) notFound();

  return <GameBattles game={game} />;
}
