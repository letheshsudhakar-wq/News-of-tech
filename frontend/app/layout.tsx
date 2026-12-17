import { demo } from "@/lib/integration/api";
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
  variable: "--font-serif",
  display: "swap",
});

const sansFont = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "News of Tech — The Living Newspaper",
  description:
    "Technology reporting, visual stories, daily briefings and personalized reading.",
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
        {demo && (
          <div className="text-center text-xs bg-paper-secondary p-1">
            Sample edition · Demonstration content
          </div>
        )}
        <AudioPlaybackProvider>{children}</AudioPlaybackProvider>
      </body>
    </html>
  );
}
