import type { Metadata } from "next";
import { Suspense } from "react";

import { BackLink } from "@/components/admin/admin-page";
import { PlayerAccount } from "@/components/admin/player-account";
import { Loading } from "@/components/page-states";

export const metadata: Metadata = { title: "Player" };

type Props = PageProps<"/admin/players/[handle]">;

export default function Page({ params }: Props) {
  return (
    <>
      <BackLink label="Players" href="/admin/players" />
      <Suspense fallback={<Loading className="h-120" />}>
        <Content params={params} />
      </Suspense>
    </>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const { handle } = await params;
  return <PlayerAccount handle={decodeURIComponent(handle)} />;
}
