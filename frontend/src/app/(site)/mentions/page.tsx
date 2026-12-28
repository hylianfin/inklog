import type { Metadata } from "next";

import { Mentions } from "@/components/battles/mentions";
import { PageMain } from "@/components/page-main";
import { mentions } from "@/lib/nav";

export const metadata: Metadata = { title: mentions.label };

export default function MentionsPage() {
  return (
    <PageMain
      title={mentions.label}
      description="Battles that other players uploaded, shown from your side. The name on each one is who uploaded it."
    >
      <Mentions />
    </PageMain>
  );
}
