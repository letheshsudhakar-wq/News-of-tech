"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";

interface ShareButtonProps {
  title: string;
  url?: string;
}

export function ShareButton({ title, url }: ShareButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const shareUrl =
      url ?? (typeof window !== "undefined" ? window.location.href : "");

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, url: shareUrl });
        return;
      } catch {
        // user cancelled or unsupported, fall through to clipboard
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        window.prompt("Copy link", shareUrl);
      }
    } else window.prompt("Copy link", shareUrl);
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={copied ? "Copied link" : "Share " + title}
      className="inline-flex items-center gap-1.5 rounded-sm border border-divider bg-transparent px-2.5 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-ink hover:text-ink cursor-pointer"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span className="text-accent">Copied</span>
        </>
      ) : (
        <>
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Share</span>
        </>
      )}
    </button>
  );
}
