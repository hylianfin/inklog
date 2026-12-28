import type { Metadata } from "next";

import { PageMain } from "@/components/page-main";
import { Settings } from "@/components/settings/settings";

export const metadata: Metadata = { title: "Settings" };

const sections = [
  { id: "profile", label: "Profile" },
  { id: "account", label: "Login" },
  { id: "logins", label: "Where you’re logged in" },
  { id: "activity", label: "Recent activity" },
  { id: "privacy", label: "Privacy" },
  { id: "import", label: "Import battles" },
  { id: "keys", label: "API key" },
  { id: "delete", label: "Delete account" },
];

export default function SettingsPage() {
  return (
    <PageMain title="Settings">
      <div className="grid items-start gap-x-10 lg:grid-cols-[180px_minmax(0,760px)]">
        <nav
          aria-label="Settings"
          className="sticky top-6 hidden gap-1 pt-3 lg:grid"
        >
          {sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className="py-2 font-semibold text-muted-foreground transition-colors hover:text-primary"
            >
              {section.label}
            </a>
          ))}
        </nav>
        <Settings />
      </div>
    </PageMain>
  );
}
