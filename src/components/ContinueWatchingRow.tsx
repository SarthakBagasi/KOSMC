"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Play, X } from "lucide-react";
import type { VideoCardDTO } from "@/types";
import {
  getContinueWatching,
  removeContinueWatching,
  type ContinueWatchingEntry,
} from "@/lib/continue-watching";

function formatRemaining(secondsLeft: number): string {
  const safe = Math.max(0, Math.floor(secondsLeft));
  if (safe < 60) return `${safe}s left`;
  const mins = Math.floor(safe / 60);
  if (mins < 60) return `${mins}m left`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hrs}h ${remMins}m left`;
}

interface ContinueWatchingRowProps {
  /** Live catalog videos carrying freshly signed thumbnail URLs. */
  videos?: VideoCardDTO[];
}

export function ContinueWatchingRow({ videos = [] }: ContinueWatchingRowProps) {
  const [items, setItems] = useState<ContinueWatchingEntry[]>([]);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const trackRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const freshThumbById = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const v of videos) {
      map.set(v.id, v.thumbnailUrl);
    }
    return map;
  }, [videos]);

  const updateBounds = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    setItems(getContinueWatching());
  }, []);

  useEffect(() => {
    updateBounds();
    window.addEventListener("resize", updateBounds);
    return () => window.removeEventListener("resize", updateBounds);
  }, [updateBounds, items.length]);

  function scrollTrack(dir: "left" | "right") {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "left" ? -380 : 380, behavior: "smooth" });
  }

  function handleDismiss(e: React.MouseEvent, id: string) {
    e.preventDefault();
    e.stopPropagation();
    setItems(removeContinueWatching(id));
  }

  if (items.length === 0) return null;

  return (
    <section className="space-y-5">
      <div className="flex items-end justify-between gap-4 border-b border-white/[0.06] pb-4">
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden="true"
            className="h-9 w-1 rounded-full bg-gradient-to-b from-cyan-300 via-sky-500 to-blue-500 shadow-[0_0_12px_rgba(56,189,248,0.6)]"
          />
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Continue Watching
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Pick up right where you left off
            </p>
          </div>
        </div>
        <span className="hidden text-xs font-medium tabular-nums text-slate-500 sm:inline">
          {items.length} in progress
        </span>
      </div>

      <div className="group/continue relative">
        {canScrollLeft && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 hidden w-16 bg-gradient-to-r from-[#0B0D10] to-transparent sm:block"
          />
        )}
        {canScrollRight && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 hidden w-20 bg-gradient-to-l from-[#0B0D10] to-transparent sm:block"
          />
        )}

        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollTrack("left")}
            aria-label="Scroll continue watching left"
            className="absolute left-2 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#0B0D10]/75 text-white shadow-[0_8px_24px_rgba(0,0,0,0.6)] ring-1 ring-white/20 backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-[#0B0D10]/95 sm:flex sm:opacity-0 sm:group-hover/continue:opacity-100"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollTrack("right")}
            aria-label="Scroll continue watching right"
            className="absolute right-2 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#0B0D10]/75 text-white shadow-[0_8px_24px_rgba(0,0,0,0.6)] ring-1 ring-white/20 backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-[#0B0D10]/95 sm:flex sm:opacity-0 sm:group-hover/continue:opacity-100"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}

        <div
          ref={trackRef}
          onScroll={updateBounds}
          className="no-scrollbar flex gap-5 overflow-x-auto pb-3 pt-1 scroll-smooth"
        >
          {items.map((item) => {
            const pct = Math.min(
              99,
              Math.max(2, Math.round((item.currentTime / item.durationSeconds) * 100))
            );
            const remaining = formatRemaining(
              item.durationSeconds - item.currentTime
            );
            const resumeHref = `/watch/${item.id}?t=${Math.floor(item.currentTime)}`;
            // Always prefer the live freshly-signed thumbnail URL from the server
            // over the potentially expired signed URL stored in localStorage.
            const liveThumb = freshThumbById.has(item.id)
              ? freshThumbById.get(item.id) ?? null
              : item.thumbnailUrl;
            const showImage = Boolean(liveThumb && !brokenIds[item.id]);

            return (
              <Link
                key={item.id}
                href={resumeHref}
                className="group relative w-72 shrink-0 overflow-hidden rounded-2xl bg-[#14171C] ring-1 ring-white/[0.08] transition-all duration-300 ease-out hover:-translate-y-1 hover:ring-blue-400/40 hover:shadow-[0_20px_50px_-18px_rgba(59,130,246,0.28)] sm:w-80"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-[#0E1116]">
                  {showImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={liveThumb!}
                      alt={item.title}
                      onError={() =>
                        setBrokenIds((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800/60 to-blue-950/70">
                      <Play className="h-8 w-8 text-blue-400/70" />
                    </div>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />

                  {/* Dismiss from Continue Watching */}
                  <button
                    type="button"
                    onClick={(e) => handleDismiss(e, item.id)}
                    aria-label={`Remove ${item.title} from Continue Watching`}
                    title="Remove"
                    className="absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-slate-200 opacity-0 backdrop-blur-md transition-all hover:bg-black/85 hover:text-white group-hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>

                  {/* Hover resume play button */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[#0B0D10] shadow-xl">
                      <Play className="h-5 w-5 fill-[#0B0D10] translate-x-[1px]" />
                    </span>
                  </div>

                  {/* Title + Remaining */}
                  <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {item.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-300">
                        {item.creatorName}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-sky-200 backdrop-blur-sm">
                      {remaining}
                    </span>
                  </div>

                  {/* Live progress bar along bottom edge */}
                  <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-blue-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
