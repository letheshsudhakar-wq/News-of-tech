import { Suspense } from "react";
import { AudioPlaybackProvider } from "@/components/Audio";
import { Install } from "@/components/Install";
export const viewport = { themeColor: "#f5f1e8" };
import type { Metadata } from "next";
import { UnifrakturMaguntia, Playfair_Display, Inter } from "next/font/google";
import "./globals.css";

const mastheadFont = UnifrakturMaguntia({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-masthead",
  display: "swap",
});

const serifFont = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-serif",
  display: "swap",
});

const sansFont = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "News of Tech — The Living Newspaper",
  description:
    "Don't just read the news. Experience it. A next-generation AI-powered technology newspaper.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${mastheadFont.variable} ${serifFont.variable} ${sansFont.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-paper text-ink antialiased selection:bg-accent/15 selection:text-ink"
      >
        <Suspense>
          <Install />
        </Suspense>
        <AudioPlaybackProvider>{children}</AudioPlaybackProvider>
      </body>
    </html>
  );
}
