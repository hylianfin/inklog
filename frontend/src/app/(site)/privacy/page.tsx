import type { Metadata } from "next";
import Link from "next/link";

import { ContactLine } from "@/components/legal/legal-page";
import { PageMain } from "@/components/page-main";
import { Card, CardContent } from "@/components/ui/card";
import { legal } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What Inklog keeps, who can see it, and how to remove it.",
};

// Short on purpose, but it has to stay true: when the backend starts to store
// or share something new, change this page and `legal.updated` with it.
export default function PrivacyPage() {
  return (
    <PageMain title="Privacy" description={`Last updated ${legal.updated}.`}>
      <Card className="max-w-190 md:py-7">
        <CardContent className="leading-[1.6] [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_h2]:mt-7 [&_h2]:scroll-mt-4 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:tracking-[-0.01em] [&_li]:mt-1.5 [&_li]:scroll-mt-4 [&_p]:mt-2 [&_p]:first:mt-0 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
          <p>
            Inklog is a free fan project. It has no ads and no tracking, and we
            don’t sell your data.
          </p>

          <h2>What we keep</h2>
          <ul>
            <li>
              <strong>Your account:</strong> your name, handle, email address
              and bio, your name in the game if you fill it in, and a scrambled form of your password. If you log in with
              Discord, also your Discord ID and picture.
            </li>
            <li>
              <strong>Your battles and Salmon Run shifts:</strong> what the game recorded, and
              anything you add, such as notes.
            </li>
            <li id="others">
              <strong>The other players in them:</strong> their in-game names,
              gear and results. Anyone can look them up by in-game name
              and open the public battles they were in.
            </li>
            <li>
              <strong>Logins and account changes:</strong> the time, your
              browser and your rough network, for 90 days, so that you can spot
              someone else getting in.
            </li>
            <li>
              <strong>Reports you send us:</strong> what you write, your name
              and email address if you give them, and your account if you’re
              logged in. We delete them a year after we’ve dealt with them.
            </li>
          </ul>

          <h2>Who can see it</h2>
          <p>
            Your profile, battles and Salmon Run shifts are public, unless you
            make them private in{" "}
            <Link href="/settings#privacy">Settings</Link>. Only you and
            Inklog’s admins can see your email address.
          </p>
          <p>
            Our database is hosted by Supabase, in Ireland. Discord and stat.ink
            are involved if you log in or import with them, and Discord profile
            pictures load from Discord. We only use the cookies that signing up
            and logging in need.
          </p>

          <h2 id="keeping">Removing it</h2>
          <p>
            <Link href="/settings#delete">Delete your account</Link> and your
            profile and battles are gone. Battles that other people uploaded
            stay.
          </p>
          <ContactLine about="To be removed from those too, or to see or correct what we have about you" />
        </CardContent>
      </Card>
    </PageMain>
  );
}
