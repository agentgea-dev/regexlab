import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RegexLab — Build, Test & Explain regex",
  description:
    "Native RegExp engine with live match highlight, capture-group table, token-by-token explain, a tested pattern library, and optional AI natural-language -> pattern.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
