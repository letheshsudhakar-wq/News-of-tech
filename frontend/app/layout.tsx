import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "News of Tech — The Living Newspaper",
  description: "AI-powered global technology newspaper (Phase 1 Foundation).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
