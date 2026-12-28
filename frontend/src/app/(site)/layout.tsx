import { LogBattleBar } from "@/components/log-battle-bar";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SiteNotice } from "@/components/site-notice";

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteNotice />
      <SiteHeader />
      {children}
      <SiteFooter />
      <LogBattleBar />
    </>
  );
}
