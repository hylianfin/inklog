import type { Metadata } from "next";
import Link from "next/link";

import {
  ContactLine,
  LegalPage,
  type LegalSection,
} from "@/components/legal/legal-page";
import { legal } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The rules for using Inklog, a free fan project for Splatoon.",
};

const sections: LegalSection[] = [
  {
    id: "agreement",
    title: "What you agree to",
    content: (
      <>
        <p>
          These terms are between you and {legal.operator}, who run Inklog
          {legal.country && ` from ${legal.country}`}. By making an account or
          using the site, you agree to them. If you don’t, please don’t use
          Inklog.
        </p>
        <p>
          Our <Link href="/privacy">privacy policy</Link> explains what we do
          with data.
        </p>
      </>
    ),
  },
  {
    id: "fan-project",
    title: "A fan project",
    content: (
      <>
        <p>
          Inklog is made by fans, for fans. It is not affiliated with, sponsored
          by or endorsed by Nintendo. Splatoon, Salmon Run and all related
          names, characters and images are trademarks and copyrights of
          Nintendo, and nothing here gives you any right to them. We use the
          names only to say which game, weapons and stages a battle is about.
        </p>
        <p>
          Inklog is free. It has no ads, sells nothing and makes no money.
        </p>
        <p>
          If you own rights to something on Inklog, or speak for someone who
          does, <a href="#reports">tell us</a> and we’ll look at it quickly.
        </p>
      </>
    ),
  },
  {
    id: "account",
    title: "Your account",
    content: (
      <ul>
        <li>
          You have to be at least {legal.minimumAge}. If the law where you live
          says you’re too young to agree to this on your own, a parent or
          guardian has to agree for you.
        </li>
        <li>Use an email address that’s yours.</li>
        <li>
          Keep your password and API key to yourself. You’re responsible
          for what’s done with them. If someone else has them, change your
          password and reset the key.
        </li>
        <li>
          Don’t pretend to be someone else, and don’t pick a name meant to
          insult or mislead people.
        </li>
      </ul>
    ),
  },
  {
    id: "your-content",
    title: "What you upload",
    content: (
      <>
        <p>
          Your battles, notes and profile stay yours. You let us store them,
          show them the way your privacy settings say, and use them to work out
          stats such as weapon win rates. We need that to run Inklog, and we
          don’t ask for more.
        </p>
        <p>
          Only upload battles that you played, and that you’re allowed to share.
          Importing from stat.ink is for your own stat.ink account, and its
          rules still apply to you there.
        </p>
        <p>
          When you delete your account, what you uploaded goes with it, as the{" "}
          <Link href="/privacy#keeping">privacy policy</Link> describes.
        </p>
      </>
    ),
  },
  {
    id: "rules",
    title: "What’s not allowed",
    content: (
      <>
        <p>Please don’t:</p>
        <ul>
          <li>
            harass, threaten or shame anyone, including players you found
            through search or met in a battle;
          </li>
          <li>upload made-up battles or tamper with results;</li>
          <li>
            post anything illegal, hateful or sexual, or anyone’s private
            details;
          </li>
          <li>
            post something that belongs to someone else without being allowed
            to, or link to pirated games, leaked game files or cheats;
          </li>
          <li>break into accounts, or look for ways around private profiles;</li>
          <li>
            overload the site, or copy large parts of its data with automated
            tools. Uploader apps that use their own key are fine.
          </li>
        </ul>
        <p>
          Found a security problem? Tell us before you tell others, and don’t
          use it on anyone’s data but your own.
        </p>
      </>
    ),
  },
  {
    id: "reports",
    title: "Reporting content",
    content: (
      <>
        <p>
          You can report anything on Inklog that you think is illegal, breaks
          these rules or uses your work without permission. You don’t need an
          account. Please tell us:
        </p>
        <ul>
          <li>the address of the page, and what on it you mean;</li>
          <li>why it’s illegal, or which rule it breaks;</li>
          <li>your name and email address, so that we can answer you;</li>
          <li>that what you say is correct, as far as you honestly know.</li>
        </ul>
        <p>
          If it’s about copyright, also say which work it is, and that you own
          it or are allowed to act for its owner.
        </p>
        <p>
          We’ll confirm that we got your report. A person then looks at it,
          decides, and tells you what we did and why. If we remove something,
          we’ll normally tell whoever posted it why. They can answer if they
          think it was a mistake, and we’ll look again.
        </p>
        <p>
          <strong>
            Accounts that repeatedly post other people’s work without permission
            are closed.
          </strong>{" "}
          Please don’t send reports that you know are false.
        </p>
        <p>
          To report something, <Link href="/report">fill in our form</Link>.
        </p>
      </>
    ),
  },
  {
    id: "ending",
    title: "Ending your account",
    content: (
      <>
        <p>
          You can <Link href="/settings#delete">delete your account</Link>{" "}
          whenever you like.
        </p>
        <p>
          We can remove content, or suspend or close an account, if it breaks
          these terms, puts others at risk or the law requires it. Unless it’s
          urgent or we’re not allowed to, we’ll tell you why, and you can ask us
          to look at it again.
        </p>
      </>
    ),
  },
  {
    id: "source-code",
    title: "The source code",
    content: (
      <p>
        Inklog’s own code is free software under the{" "}
        <a href="https://www.gnu.org/licenses/gpl-3.0.html">
          GNU General Public License
        </a>
        , version 3 or later. That license, not these terms, says what you can do
        with the code. It doesn’t cover the pixel icons, which are by{" "}
        <a href="https://github.com/hacceuee/s3-pixel-icons">hacceuee</a> and
        may only be used without making money, or anything that belongs to
        Nintendo.
      </p>
    ),
  },
  {
    id: "no-promises",
    title: "No promises",
    content: (
      <>
        <p>
          Inklog is free and made in people’s spare time, so it comes as it is.
          Stats can be wrong or incomplete, features can change, and the site
          can go down or close for good. If we close it, we’ll try to give you
          time to save your data. Keep your own copy of anything you can’t
          afford to lose.
        </p>
        <p>
          As far as the law allows, we’re not liable for losses that come from
          using Inklog or from not being able to. That doesn’t apply to harm we
          cause on purpose or through gross negligence, to death or injury, or
          to anything else the law doesn’t let us exclude.
        </p>
        <p>
          <strong>
            None of this takes away the rights that consumer law gives you where
            you live.
          </strong>
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes",
    content: (
      <p>
        We can change these terms, for example when Inklog gets new features.
        We’ll update the date at the top, and announce big changes on the site at
        least 14 days before they start. If you don’t agree with them, you can
        delete your account before then.
      </p>
    ),
  },
  ...(legal.country
    ? [
        {
          id: "law",
          title: "Which law applies",
          content: (
            <p>
              The law of {legal.country} applies to these terms. If you’re a
              consumer, you also keep the protection of the law where you live,
              and you can go to court there.
            </p>
          ),
        },
      ]
    : []),
  {
    id: "contact",
    title: "Contact",
    content: <ContactLine about="For questions about these terms" />,
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of service"
      summary={
        <ul className="mt-2">
          <li>
            Inklog is a free fan project that makes no money. It’s not part of
            Nintendo.
          </li>
          <li>You need to be at least {legal.minimumAge} to have an account.</li>
          <li>Your battles stay yours. Only upload ones you played.</li>
          <li>Don’t harass the players you find here.</li>
          <li>You can report anything that shouldn’t be here.</li>
          <li>It comes without promises, so stats can be wrong.</li>
        </ul>
      }
      sections={sections}
    />
  );
}
