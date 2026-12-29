import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PlusIcon } from "lucide-react";

import { DownloadButtons } from "@/components/download/download-buttons";
import { RiskWarning } from "@/components/download/risk-warning";
import { latestDesktopApp } from "@/lib/desktop-app";
import { download, github, uploaders } from "@/lib/nav";

import appWindow from "../../../../public/images/desktop-app.webp";

export const metadata: Metadata = {
  title: download.label,
  description:
    "Leave the Inklog app open while you play, and every battle and Salmon Run shift lands on Inklog by itself. For Mac and Windows.",
};

const steps = [
  {
    title: "Open it",
    text: "Your computer asks if you trust it the first time.",
  },
  {
    title: "Sign in with Nintendo",
    text: "Once. After that it stays connected.",
  },
  {
    title: "Paste your Inklog key",
    text: (
      <>
        It’s in your <Link href="/settings#keys">settings</Link>. That’s all.
      </>
    ),
  },
];

const questions = [
  {
    question: "My computer says it can’t be opened",
    answer: (
      <>
        <p>
          That’s because the app isn’t signed with a paid Apple or Microsoft
          certificate.
        </p>
        <p>
          <strong>Mac:</strong> drag Inklog into Applications and open it. Then
          go to System Settings, Privacy & Security, scroll down and choose{" "}
          <strong>Open Anyway</strong>.
        </p>
        <p>
          <strong>Windows:</strong> choose <strong>More info</strong>, then{" "}
          <strong>Run anyway</strong>.
        </p>
      </>
    ),
  },
  {
    question: "What does it share, and with whom?",
    answer: (
      <p>
        It sends your battles and shifts to Inklog. Signing in to Nintendo needs
        help from{" "}
        <a href="https://github.com/samuelthomas2774/nxapi-znca-api">nxapi</a>,
        a service run by neither Nintendo nor Inklog. The app shows what nxapi
        receives and asks you first. It’s never your password.
      </p>
    ),
  },
  {
    question: "Does it work on Windows?",
    answer: (
      <p>
        It passes its automatic tests there, but it hasn’t been tried with a
        real account yet. If something goes wrong,{" "}
        <a href={`${github}/issues`}>tell us on GitHub</a>.
      </p>
    ),
  },
  {
    question: "Can I do it without the app?",
    answer: (
      <p>
        Yes. You can <Link href={uploaders.href}>use s3s</Link>,{" "}
        <Link href="/settings#import">import from stat.ink</Link> or{" "}
        <Link href="/battles/new">log a battle by hand</Link>.
      </p>
    ),
  },
];

export default async function DownloadPage() {
  const app = await latestDesktopApp();

  return (
    <main className="mx-auto w-full max-w-307 flex-1 px-4 pt-10 md:px-6 md:pt-14 [&_a:not([class])]:font-semibold [&_a:not([class])]:text-primary [&_a:not([class])]:underline [&_a:not([class])]:underline-offset-2">
      <div className="text-center">
        <Image
          src="/app-icon.svg"
          alt=""
          width={76}
          height={76}
          loading="eager"
          className="mx-auto"
        />
        <h1 className="mt-4 text-[3.25rem] leading-none font-extrabold tracking-[-0.045em] md:text-[4rem]">
          Play. It logs.
        </h1>
        <p className="mx-auto mt-4 max-w-140 text-lg text-balance md:text-xl">
          Leave the app open, and every battle and Salmon Run shift lands on
          Inklog by itself.
        </p>
        <RiskWarning className="mx-auto mt-6 max-w-150" />
        <DownloadButtons app={app} />
      </div>

      {/* Phones see the left part of the window, large enough to read. */}
      <div className="mt-9 h-100 overflow-hidden rounded-xl bg-primary bg-[radial-gradient(55%_75%_at_0%_100%,#1aad99,#1aad99b0_38%,#1aad9900),radial-gradient(55%_80%_at_100%_0%,#e03873,#e03873a8_40%,#e0387300)] pt-8 pl-6 sm:h-auto sm:px-[8%] sm:pt-[5%] md:mt-11 md:rounded-3xl">
        <div className="relative w-160 overflow-hidden rounded-xl shadow-[0_30px_70px_rgb(30_5_90/0.45)] sm:aspect-[1.76] sm:w-full sm:rounded-b-none">
          <Image
            src={appWindow}
            alt="The Inklog app: a list of battles with their scores, and one of them opened with both teams"
            loading="eager"
            sizes="(min-width: 1228px) 992px, (min-width: 640px) 80vw, 640px"
            className="w-full"
          />
          {/* The window's own buttons, which the picture doesn't have. */}
          <div
            aria-hidden="true"
            className="absolute top-[2.4%] left-[1.5%] flex w-[5.4%] gap-[14%] *:aspect-square *:flex-1 *:rounded-full"
          >
            <span className="bg-[#ff5f57]" />
            <span className="bg-[#febc2e]" />
            <span className="bg-[#28c840]" />
          </div>
        </div>
      </div>

      <h2 className="sr-only">How to set it up</h2>
      <ol className="mt-10 grid gap-x-10 gap-y-7 md:mt-13 md:grid-cols-3">
        {steps.map(({ title, text }, index) => (
          <li key={title} className="flex gap-4.5">
            <span
              aria-hidden="true"
              className="w-9 flex-none text-[3.75rem] leading-[0.85] font-extrabold tracking-[-0.05em] text-primary"
            >
              {index + 1}
            </span>
            <div>
              <h3 className="text-xl font-bold">{title}</h3>
              <p className="mt-1 text-balance text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="sr-only">Questions</h2>
      <div className="mt-10 divide-y divide-input/60 border-y border-input/60 md:mt-12">
        {questions.map(({ question, answer }) => (
          <details key={question} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4.5 text-lg font-bold [&::-webkit-details-marker]:hidden">
              {question}
              <PlusIcon className="size-6 flex-none transition-transform group-open:rotate-45 motion-reduce:transition-none" />
            </summary>
            <div className="max-w-190 space-y-3 pb-5 leading-[1.6]">
              {answer}
            </div>
          </details>
        ))}
      </div>

      <RiskWarning className="mt-10" />
    </main>
  );
}
