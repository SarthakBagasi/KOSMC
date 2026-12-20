"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import type { WatchFeedVideo } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { WatchPlayer } from "./WatchPlayer";

interface WatchFeedProps {
  videos: WatchFeedVideo[];
  isAuthenticated: boolean;
  watchlistIds: string[];
}

export function WatchFeed({
  videos,
  isAuthenticated,
  watchlistIds,
}: WatchFeedProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<Array<HTMLElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const watchlistSet = useMemo(() => new Set(watchlistIds), [watchlistIds]);
  const count = videos.length;

  const scrollToIndex = useCallback(
    (index: number) => {
      if (index < 0 || index >= count) return;
      const target = slideRefs.current[index];
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    },
    [count]
  );

  // Observe which video slide is centered in the scroll-snap container
  useEffect(() => {
    const root = containerRef.current;
    if (!root || count <= 1) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
            const idx = Number(
              (entry.target as HTMLElement).dataset.slideIndex ?? "0"
            );
            if (!Number.isNaN(idx)) {
              setActiveIndex(idx);
            }
          }
        }
      },
      {
        root,
        threshold: [0.55, 0.75],
      }
    );

    slideRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [count]);

  // Sync browser URL as user scrolls from one video to the next
  useEffect(() => {
    const current = videos[activeIndex];
    if (!current) return;
    const expectedPath = `/watch/${current.id}`;
    if (
      typeof window !== "undefined" &&
      window.location.pathname !== expectedPath
    ) {
      window.history.replaceState(null, "", expectedPath);
    }
  }, [activeIndex, videos]);

  // Keyboard navigation (ArrowDown / ArrowUp)
  useEffect(() => {
    if (count <= 1) return;
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowDown" || e.key === "j") {
        e.preventDefault();
        scrollToIndex(Math.min(count - 1, activeIndex + 1));
      } else if (e.key === "ArrowUp" || e.key === "k") {
        e.preventDefault();
        scrollToIndex(Math.max(0, activeIndex - 1));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, count, scrollToIndex]);

  return (
    <div className="relative flex h-[calc(100dvh-4rem)] w-full flex-col bg-[#0B0D10]">
      {/* Subtle floating top bar */}
      <div className="pointer-events-none absolute left-0 right-0 top-0 z-30 mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5 sm:px-6 lg:px-8">
        <Link
          href="/browse"
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-[#0B0D10]/75 px-3.5 py-1.5 text-xs font-medium text-slate-300 backdrop-blur-md transition-colors hover:border-blue-500/40 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Catalog
        </Link>

        {count > 1 && (
          <span className="rounded-full border border-white/[0.1] bg-[#0B0D10]/75 px-3 py-1 text-[11px] font-medium tabular-nums text-slate-300 backdrop-blur-md">
            {activeIndex + 1} / {count}
          </span>
        )}
      </div>

      {/* Vertical Scroll-Snap Video Feed */}
      <div
        ref={containerRef}
        className="no-scrollbar h-full w-full snap-y snap-mandatory overflow-y-auto scroll-smooth"
      >
        {videos.map((video, idx) => {
          const isActive = idx === activeIndex;
          const shouldLoad = Math.abs(idx - activeIndex) <= 1;

          return (
            <section
              key={video.id}
              ref={(el) => {
                slideRefs.current[idx] = el;
              }}
              data-slide-index={idx}
              aria-label={`Now watching: ${video.title}`}
              className="flex h-[calc(100dvh-4rem)] w-full snap-start snap-always flex-col justify-center overflow-y-auto px-3 pb-6 pt-12 sm:px-6 lg:px-8"
            >
              <div className="mx-auto w-full max-w-5xl">
                <WatchPlayer
                  video={video}
                  isAuthenticated={isAuthenticated}
                  initialInWatchlist={watchlistSet.has(video.id)}
                  isActive={isActive}
                  shouldLoad={shouldLoad}
                  compact={count > 1}
                />

                {count > 1 && idx < count - 1 && isActive && (
                  <div className="mt-3 flex justify-center">
                    <button
                      type="button"
                      onClick={() => scrollToIndex(idx + 1)}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-slate-400 transition-colors hover:bg-white/[0.05] hover:text-white"
                    >
                      <span>Up next: {videos[idx + 1].title}</span>
                      <ChevronDown className="h-3.5 w-3.5 text-blue-400" />
                    </button>
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Floating Previous / Next rail buttons + vertical progress dots (desktop) */}
      {count > 1 && (
        <div className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-2.5 md:flex">
          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex - 1)}
            disabled={activeIndex === 0}
            aria-label="Previous video"
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.12] bg-[#14171C]/90 text-slate-200 backdrop-blur-md transition-all",
              activeIndex === 0
                ? "cursor-not-allowed opacity-30"
                : "hover:border-blue-500/50 hover:bg-blue-500/15 hover:text-white"
            )}
          >
            <ChevronUp className="h-5 w-5" />
          </button>

          <div className="flex flex-col items-center gap-1.5 py-1">
            {videos.slice(0, 10).map((v, idx) => (
              <button
                key={v.id}
                type="button"
                onClick={() => scrollToIndex(idx)}
                title={v.title}
                aria-label={`Jump to ${v.title}`}
                className={cn(
                  "w-1.5 rounded-full transition-all duration-300",
                  idx === activeIndex
                    ? "h-6 bg-blue-400 shadow-[0_0_12px_rgba(59,130,246,0.75)]"
                    : "h-1.5 bg-white/25 hover:bg-white/55"
                )}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => scrollToIndex(activeIndex + 1)}
            disabled={activeIndex === count - 1}
            aria-label="Next video"
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.12] bg-[#14171C]/90 text-slate-200 backdrop-blur-md transition-all",
              activeIndex === count - 1
                ? "cursor-not-allowed opacity-30"
                : "hover:border-blue-500/50 hover:bg-blue-500/15 hover:text-white"
            )}
          >
            <ChevronDown className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}
