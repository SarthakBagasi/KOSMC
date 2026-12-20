"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Bookmark,
  Clock,
  Eye,
  LayoutGrid,
  List,
  Loader2,
  Play,
  X,
} from "lucide-react";
import type { VideoCardDTO } from "@/types";
import { cn, formatDuration, formatViews } from "@/lib/utils";

interface WatchlistGridProps {
  initialVideos: VideoCardDTO[];
}

export function WatchlistGrid({ initialVideos }: WatchlistGridProps) {
  const [videos, setVideos] = useState<VideoCardDTO[]>(initialVideos);
  const [selectedGenre, setSelectedGenre] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [removingId, setRemovingId] = useState<string | null>(null);

  const genres = useMemo(() => {
    const names = new Set<string>();
    for (const v of videos) {
      if (v.categoryName) names.add(v.categoryName);
    }
    return Array.from(names).sort();
  }, [videos]);

  const filteredVideos = useMemo(() => {
    if (selectedGenre === "all") return videos;
    return videos.filter((v) => v.categoryName === selectedGenre);
  }, [videos, selectedGenre]);

  async function handleRemove(videoId: string) {
    setRemovingId(videoId);
    try {
      const res = await fetch(`/api/watchlist/${videoId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to remove");
      setVideos((prev) => prev.filter((v) => v.id !== videoId));
      toast.success("Removed from watchlist");
    } catch {
      toast.error("Unable to remove item. Please try again.");
    } finally {
      setRemovingId(null);
    }
  }

  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#14171C]/70 px-6 py-20 text-center">
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.04] text-slate-300">
          <Bookmark className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-semibold text-white">
          Your watchlist is empty
        </h2>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
          Bookmark films, documentaries, and premieres while browsing to build
          your personal screening queue.
        </p>
        <Link
          href="/browse"
          className="mt-7 inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#0B0D10] transition-all hover:scale-[1.02] hover:bg-blue-50"
        >
          Browse Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toolbar: genre chips + layout switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setSelectedGenre("all")}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
              selectedGenre === "all"
                ? "bg-white text-[#0B0D10]"
                : "border border-white/[0.1] bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white"
            )}
          >
            All ({videos.length})
          </button>
          {genres.map((genre) => {
            const count = videos.filter((v) => v.categoryName === genre).length;
            const active = selectedGenre === genre;
            return (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                  active
                    ? "bg-white text-[#0B0D10]"
                    : "border border-white/[0.1] bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white"
                )}
              >
                {genre} ({count})
              </button>
            );
          })}
        </div>

        <div className="inline-flex shrink-0 self-start rounded-full border border-white/[0.1] bg-white/[0.03] p-1 sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            aria-label="Grid view"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all",
              viewMode === "grid"
                ? "bg-white/15 text-white"
                : "text-slate-400 hover:text-slate-200"
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            aria-label="Queue list view"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-all",
              viewMode === "list"
                ? "bg-white/15 text-white"
                : "text-slate-400 hover:text-slate-200"
            )}
          >
            <List className="h-3.5 w-3.5" />
            Queue
          </button>
        </div>
      </div>

      {/* Empty filter state */}
      {filteredVideos.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#14171C]/60 px-6 py-12 text-center">
          <p className="text-sm text-slate-300">
            No saved titles in <span className="font-semibold text-white">{selectedGenre}</span>.
          </p>
          <button
            type="button"
            onClick={() => setSelectedGenre("all")}
            className="mt-4 rounded-full border border-white/15 px-4 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/35 hover:text-white"
          >
            Show all saved titles
          </button>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredVideos.map((video) => {
            const isRemoving = removingId === video.id;
            return (
              <article
                key={video.id}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#14171C] transition-all duration-300 hover:-translate-y-1 hover:border-white/[0.18] hover:shadow-[0_24px_50px_-24px_rgba(0,0,0,0.85)]"
              >
                {/* Thumbnail */}
                <Link
                  href={`/watch/${video.id}`}
                  className="relative aspect-video w-full overflow-hidden bg-black"
                >
                  {video.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      className="h-full w-full object-cover brightness-105 transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-xs text-slate-500">
                      No Artwork
                    </div>
                  )}

                  {/* Subtle hover play overlay */}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#0B0D10] shadow-xl transition-transform duration-300 group-hover:scale-105">
                      <Play className="h-4 w-4 fill-[#0B0D10] translate-x-[1px]" />
                    </span>
                  </div>

                  {/* Category pill */}
                  {video.categoryName && (
                    <span className="absolute left-2.5 top-2.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-0.5 text-[10px] font-medium text-slate-100 backdrop-blur-md">
                      {video.categoryName}
                    </span>
                  )}

                  {/* Duration badge */}
                  <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-sm">
                    {formatDuration(video.durationSeconds)}
                  </span>
                </Link>

                {/* Quick remove button */}
                <button
                  type="button"
                  onClick={() => handleRemove(video.id)}
                  disabled={isRemoving}
                  title="Remove from watchlist"
                  aria-label={`Remove ${video.title} from watchlist`}
                  className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-black/65 text-slate-200 backdrop-blur-md transition-all hover:border-red-400/50 hover:bg-red-500/80 hover:text-white disabled:opacity-60 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  {isRemoving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <X className="h-3.5 w-3.5" />
                  )}
                </button>

                {/* Details */}
                <div className="flex flex-1 flex-col gap-1.5 p-4">
                  <Link
                    href={`/watch/${video.id}`}
                    className="line-clamp-1 text-sm font-semibold text-white transition-colors group-hover:text-blue-300"
                  >
                    {video.title}
                  </Link>
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
                    {video.description || "Independent premiere on KOSMC Stream."}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-2.5 text-[11px] text-slate-400">
                    <span className="truncate font-medium text-slate-300">
                      {video.creatorName}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
                      <Eye className="h-3 w-3" />
                      {formatViews(video.viewsCount)}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Numbered Queue List View */
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#14171C]/70">
          {filteredVideos.map((video, index) => {
            const isRemoving = removingId === video.id;
            return (
              <div
                key={video.id}
                className="group flex flex-col gap-4 p-4 transition-colors hover:bg-white/[0.03] sm:flex-row sm:items-center sm:p-5"
              >
                <span className="hidden w-7 shrink-0 text-center text-sm font-semibold tabular-nums text-slate-500 sm:block">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <Link
                  href={`/watch/${video.id}`}
                  className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-black sm:w-44"
                >
                  {video.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      className="h-full w-full object-cover brightness-105 transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-slate-900 text-xs text-slate-500">
                      No Artwork
                    </div>
                  )}
                  <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#0B0D10]">
                      <Play className="h-3.5 w-3.5 fill-[#0B0D10] translate-x-[0.5px]" />
                    </span>
                  </div>
                </Link>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {video.categoryName && (
                      <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-medium text-slate-300">
                        {video.categoryName}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-slate-400">
                      <Clock className="h-3 w-3" />
                      {formatDuration(video.durationSeconds)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-slate-400">
                      <Eye className="h-3 w-3" />
                      {formatViews(video.viewsCount)}
                    </span>
                  </div>

                  <Link
                    href={`/watch/${video.id}`}
                    className="block truncate text-base font-semibold text-white transition-colors group-hover:text-blue-300"
                  >
                    {video.title}
                  </Link>
                  <p className="line-clamp-1 text-xs text-slate-400">
                    {video.creatorName}
                    {video.description ? ` · ${video.description}` : ""}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href={`/watch/${video.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-4 py-1.5 text-xs font-semibold text-white transition-all hover:bg-white hover:text-[#0B0D10]"
                  >
                    <Play className="h-3 w-3 fill-current" />
                    Watch
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleRemove(video.id)}
                    disabled={isRemoving}
                    title="Remove from watchlist"
                    aria-label={`Remove ${video.title} from watchlist`}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.1] text-slate-400 transition-colors hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-300 disabled:opacity-50"
                  >
                    {isRemoving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <X className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
