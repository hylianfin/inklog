import type { Metadata } from "next";
import { Suspense } from "react";

import { ShiftLoading, ShiftView } from "@/components/shift/shift-view";

export const metadata: Metadata = { title: "Salmon Run shift" };

type Props = PageProps<"/salmon-run/[id]">;

export default function ShiftPage({ params }: Props) {
  return (
    <main className="mx-auto grid w-full max-w-307 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-3 px-4 pt-4 md:gap-4 md:px-6 md:pt-6">
      <Suspense fallback={<ShiftLoading />}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  const { id } = await params;
  return <ShiftView id={id} />;
}
