import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Regex Lab — Test, Explain & Master Regular Expressions",
  description:
    "Test regex live with highlighted matches, read any pattern explained in plain English, preview find & replace, and use a library of battle-tested patterns. Free, no sign-up, 100% client-side.",
  keywords: [
    "regex tester",
    "regular expression tester",
    "regex explainer",
    "regex101 alternative",
    "regex cheat sheet",
    "regex pattern library",
    "test regex online",
  ],
  openGraph: {
    title: "Regex Lab — Test, Explain & Master Regular Expressions",
    description:
      "Test regex live with highlighted matches, read any pattern explained in plain English, and use a library of battle-tested patterns. Free, no sign-up.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
