"use client";

import { useCallback, useId, useEffect, useRef, useState } from "react";
import Image from "@/components/Poster";
import Link from "next/link";
import { Play, Pause, Film } from "lucide-react";
import { Story } from "@/lib/types";
import { SaveButton } from "./SaveButton";

interface LivingVisualCardProps {
  embedded?: boolean;
  story: Story;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onSelectStory?: (story: Story) => void;
}

const ACTIVE_VIDEO_EVENT = "not:video-play";

export function LivingVisualCard({
  story,
  embedded,
  isSaved,
  onToggleSave,
  onSelectStory,
}: LivingVisualCardProps) {
  const instance = useId();
  const [loading, setLoading] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [hasError, setHasError] = useState(false);

  const hasVideo =
    Boolean(story.motionVideoUrl) &&
    !hasError &&
    (!story.generationStatus ||
      ["ready", "completed"].includes(story.generationStatus));

  const stopPlayback = useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setLoading(false);
  }, []);

  const startPlayback = useCallback(() => {
    if (!hasVideo || !videoRef.current) return;
    setLoading(true);
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);

    window.dispatchEvent(
      new CustomEvent(ACTIVE_VIDEO_EVENT, { detail: { id: instance } }),
    );

    videoRef.current
      .play()
      .then(() => {
        if (!videoRef.current?.paused) setIsPlaying(true);
        setLoading(false);
      })
      .catch((e) => {
        setLoading(false);
        if (e.name !== "AbortError") setHasError(true);
        setIsPlaying(false);
      });
  }, [hasVideo, instance]);

  // Pause when another card starts playing, tab hides, or card leaves viewport
  useEffect(() => {
    const onOtherPlay = (e: Event) => {
      const custom = e as CustomEvent<{ id: string }>;
      if (custom.detail?.id !== instance) {
        stopPlayback();
      }
    };
    const onVisibilityChange = () => {
      if (document.hidden) stopPlayback();
    };

    window.addEventListener(ACTIVE_VIDEO_EVENT, onOtherPlay);
    document.addEventListener("visibilitychange", onVisibilityChange);

    const el = cardRef.current;
    let observer: IntersectionObserver | null = null;
    if (el && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries[0] && !entries[0].isIntersecting) {
            stopPlayback();
          }
        },
        { threshold: 0.15 },
      );
      observer.observe(el);
    }

    return () => {
      window.removeEventListener(ACTIVE_VIDEO_EVENT, onOtherPlay);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      observer?.disconnect();
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    };
  }, [instance, stopPlayback]);

  const handleMouseEnter = () => {
    if (
      !hasVideo ||
      !matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)")
        .matches ||
      (navigator as Navigator & { connection?: { saveData?: boolean } })
        .connection?.saveData
    )
      return;
    hoverTimerRef.current = setTimeout(() => {
      startPlayback();
    }, 220);
  };

  const togglePlayback = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!hasVideo) {
      onSelectStory?.(story);
      return;
    }
    if (isPlaying || loading) {
      stopPlayback();
    } else {
      startPlayback();
    }
  };

  return (
    <article
      ref={cardRef}
      className="group flex flex-col border border-divider bg-paper"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") handleMouseEnter();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") stopPlayback();
      }}
    >
      <div className="relative overflow-hidden bg-ink">
        <Image
          src={story.posterImageUrl}
          alt={story.mediaAlt ?? story.headline}
          width={800}
          height={500}
          loading="lazy"
          className={`aspect-[16/10] w-full object-cover transition-opacity duration-300 ${
            isPlaying ? "opacity-0" : "opacity-100"
          }`}
        />

        {hasVideo && (
          <video
            ref={videoRef}
            aria-label={story.mediaAlt || story.headline}
            preload="none"
            muted
            playsInline
            loop
            onError={() => {
              setHasError(true);
              setIsPlaying(false);
            }}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
              isPlaying ? "opacity-100" : "opacity-0"
            }`}
          >
            {[story.motionVideoUrl, ...(story.alternativeVideos ?? [])].map(
              (src, i, all) => (
                <source
                  key={src}
                  src={src}
                  onError={() => {
                    if (i === all.length - 1) {
                      setHasError(true);
                      setLoading(false);
                      setIsPlaying(false);
                    }
                  }}
                />
              ),
            )}
          </video>
        )}

        <div className="absolute left-3 top-3 flex items-center gap-1.5 bg-ink/85 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-paper">
          <Film className="h-3 w-3 text-accent" aria-hidden="true" />
          <span>
            {loading
              ? "Loading…"
              : hasError
                ? "Playback unavailable"
                : hasVideo
                  ? "Living Visual"
                  : story.generationStatus || "Static Preview"}
          </span>
          {hasVideo && story.visualDuration && (
            <>
              <span aria-hidden="true">·</span>
              <span>{story.visualDuration}</span>
            </>
          )}
        </div>

        {hasVideo && (
          <button
            type="button"
            onClick={togglePlayback}
            aria-label={
              hasVideo
                ? isPlaying
                  ? `Pause ${story.headline}`
                  : `Play ${story.headline}`
                : `Read ${story.headline}`
            }
            className="absolute bottom-3 right-3 inline-flex h-11 w-11 after:absolute after:inset-[-5px] items-center justify-center rounded-full border border-paper/40 bg-ink/85 text-paper transition-colors hover:bg-accent cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 translate-x-0.5" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-accent">
            {story.categoryLabel}{" "}
            {story.isAiGeneratedIllustration && " · AI-generated visual"}
          </span>
          {story.mediaAttribution && (
            <p className="text-xs text-ink-muted">{story.mediaAttribution}</p>
          )}
          {!embedded && (
            <Link
              href={`/article/${story.slug}`}
              className="mt-1 block text-left"
            >
              <h3 className="font-serif text-lg font-bold leading-snug text-ink group-hover:text-accent transition-colors">
                {story.headline}
              </h3>
            </Link>
          )}
        </div>

        {!embedded && (
          <div className="mt-4 flex items-center justify-between border-t border-divider pt-3 text-xs text-ink-muted">
            <span>{story.readingTime}</span>
            <SaveButton
              isSaved={isSaved}
              onToggle={() => onToggleSave(story.id)}
              label={story.headline}
              compact
            />
          </div>
        )}
      </div>
    </article>
  );
}
