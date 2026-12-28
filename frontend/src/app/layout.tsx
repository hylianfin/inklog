import type { Metadata, Viewport } from "next";
import { Figtree } from "next/font/google";

import { Providers } from "@/components/providers";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Inklog", template: "%s · Inklog" },
  description:
    "Track your Splatoon battles, weapons and Salmon Run shifts. A free fan project.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${figtree.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        <Providers>{children}</Providers>
        <Toaster theme="light" position="top-center" />
      </body>
    </html>
  );
}
