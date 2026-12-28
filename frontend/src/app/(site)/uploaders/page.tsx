import type { Metadata } from "next";
import Link from "next/link";

import { PageMain } from "@/components/page-main";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Code } from "@/components/uploaders/code";
import { download, uploaders } from "@/lib/nav";

export const metadata: Metadata = {
  title: uploaders.label,
  description: "Let an app send your Splatoon 3 battles to Inklog by itself.",
};

// In Python because it's the same on every system, and s3s needs it anyway.
const changeAddress = `python3 -c "import pathlib; p = pathlib.Path('s3s.py'); p.write_text(p.read_text('utf-8').replace('https://stat.ink/api/v3', '{origin}/api/v3'), 'utf-8')"`;

const routes = [
  ["GET /api/v3/key", "Check that a key works, and whose it is"],
  ["POST /api/v3/battle", "Send a battle"],
  ["GET /api/v3/s3s/uuid-list", "The battles you sent last, to skip them"],
  ["POST /api/v3/salmon", "Send a Salmon Run shift"],
  ["GET /api/v3/salmon/uuid-list", "The shifts you sent last"],
  ["GET /api/v3/weapon", "Weapons, with their names in every language"],
  ["GET /api/v3/stage", "Stages"],
  ["GET /api/v3/salmon/weapon", "Weapons in Salmon Run"],
  ["POST /api/v2/battle", "Send a battle of Splatoon 2"],
  [
    "GET /api/v2/user-battle?only=splatnet_number",
    "The Splatoon 2 battles you sent last",
  ],
];

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="leading-[1.6] [&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_p]:mt-2">
        <CardTitle>{title}</CardTitle>
        {children}
      </CardContent>
    </Card>
  );
}

export default function UploadersPage() {
  return (
    <PageMain
      title={uploaders.label}
      description="An uploader app reads your battles from Nintendo’s app and sends them to Inklog. Apps made for stat.ink work here too."
    >
      <div className="grid max-w-190 gap-3 md:gap-4">
        <Section title="The easy way">
          <p>
            <Link href={download.href}>Inklog’s own app</Link> does all of this
            for you, on Mac and Windows. The rest of this page is for people who
            would rather use s3s.
          </p>
        </Section>
        <Section title="Before you start">
          <p>
            This guide is for s3s, a free app you run on your computer. You need
            Python and Git, and to have opened SplatNet 3 on your phone once.
          </p>
          <p>
            s3s isn’t made by Nintendo or by Inklog. To log in for you, it
            shares a login token with another service. Read{" "}
            <a href="https://github.com/frozenpandaman/s3s#readme">its page</a>{" "}
            first, and decide if you’re fine with that.
          </p>
        </Section>
        <Section title="1. Copy your API key">
          <p>
            It’s in your <Link href="/settings#keys">settings</Link>. It can
            only add battles and shifts, and can’t change your account.
          </p>
        </Section>
        <Section title="2. Get s3s">
          <Code>
            {
              "git clone https://github.com/frozenpandaman/s3s.git s3s-inklog\ncd s3s-inklog\npython3 -m pip install -r requirements.txt"
            }
          </Code>
          <p>
            Already use s3s for stat.ink? Keep it as it is. This makes a second
            copy, so both sites get your battles.
          </p>
        </Section>
        <Section title="3. Point it at Inklog">
          <p>
            s3s sends to stat.ink unless you change its address. Run this in the
            same folder, and again whenever you update s3s.
          </p>
          <Code>{changeAddress}</Code>
        </Section>
        <Section title="4. Upload">
          <p>
            The first time, s3s asks for a “stat.ink API key”. Paste your Inklog
            key there, then follow its steps to log in to Nintendo.
          </p>
          <Code>python3 s3s.py -r</Code>
          <p>
            That sends the battles and shifts Inklog doesn’t have yet. Nintendo
            only keeps the latest 50 of each mode, so to miss nothing, leave
            this running while you play:
          </p>
          <Code>python3 s3s.py -M</Code>
        </Section>
        <Section title="Splatoon 2">
          <p>
            Inklog also takes battles from{" "}
            <a href="https://github.com/frozenpandaman/splatnet2statink#readme">
              splatnet2statink
            </a>
            , made by the same people as s3s. Get it like s3s, change its
            address from <code>https://stat.ink</code> to{" "}
            Inklog’s, and give it your Inklog key. Salmon Run
            shifts of Splatoon 2 aren’t kept yet.
          </p>
          <p>
            Battles of both older games that are already on stat.ink can be
            imported from your <Link href="/settings">settings</Link>.
          </p>
        </Section>
        <Section title="Make your own uploader">
          <p>
            First check the key. Inklog answers with your handle, or with a 401 if it doesn’t work:
          </p>
          <Code>
            {'curl {origin}/api/v3/key -H "Authorization: Bearer YOUR_KEY"'}
          </Code>
          <p>
            Inklog takes{" "}
            <a href="https://github.com/fetus-hina/stat.ink/wiki">
              stat.ink’s Splatoon 3 format
            </a>
            , and{" "}
            <a href="https://github.com/fetus-hina/stat.ink/blob/master/doc/api-2/post-battle.md">
              the one for Splatoon 2
            </a>
            , as JSON or MessagePack. Send your key with every request to add something:
          </p>
          <Code>
            {
              'curl {origin}/api/v3/battle \\\n  -H "Authorization: Bearer YOUR_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d \'{"test": "yes", "lobby": "regular", "rule": "nawabari", "stage": "yunohana", "weapon": "sshooter", "result": "win"}\''
            }
          </Code>
          <p>
            With <code>&quot;test&quot;: &quot;yes&quot;</code>, a battle is
            checked but not saved. Give each battle its own <code>uuid</code>,
            and sending it twice saves it once.
          </p>
          <dl className="mt-4 divide-y">
            {routes.map(([route, description]) => (
              <div
                key={route}
                className="grid gap-x-5 py-2.5 sm:grid-cols-[270px_1fr]"
              >
                <dt className="font-mono text-sm leading-[1.7]">{route}</dt>
                <dd className="text-muted-foreground">{description}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </div>
    </PageMain>
  );
}
