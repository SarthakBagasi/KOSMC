"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Eye, Film, Lock, Play } from "lucide-react";
import type { VideoCardDTO } from "@/types";
import { cn, formatDuration, formatViews } from "@/lib/utils";

interface CreatorReleasesProps {
  videos: VideoCardDTO[];
}

type SortKey = "popular" | "newest" | "longest";

export function CreatorReleases({ videos }: CreatorReleasesProps) {
  const [selectedGenre, setSelectedGenre] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortKey>("popular");

  const genres = useMemo(() => {
    const names = new Set<string>();
    for (const v of videos) {
      if (v.categoryName) names.add(v.categoryName);
    }
    return Array.from(names).sort();
  }, [videos]);

  const filteredVideos = useMemo(() => {
    const list =
      selectedGenre === "all"
        ? [...videos]
        : videos.filter((v) => v.categoryName === selectedGenre);

    if (sortBy === "popular") {
      list.sort((a, b) => b.viewsCount - a.viewsCount);
    } else if (sortBy === "newest") {
      list.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else {
      list.sort((a, b) => b.durationSeconds - a.durationSeconds);
    }
    return list;
  }, [videos, selectedGenre, sortBy]);

  if (videos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#14171C]/60 px-6 py-20 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.04] text-slate-400">
          <Film className="h-5 w-5" />
        </div>
        <h3 className="text-base font-semibold text-white">
          No published releases yet
        </h3>
        <p className="mt-1.5 max-w-sm text-sm text-slate-400">
          This creator hasn&apos;t published any publicly available titles yet.
        </p>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      {/* Heading + Filter/Sort bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="h-6 w-1 rounded-full bg-blue-500"
          />
          <h2 className="text-xl font-bold tracking-tight text-white">
            Releases
          </h2>
          <span className="text-xs font-medium tabular-nums text-slate-500">
            {filteredVideos.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {genres.length > 1 && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setSelectedGenre("all")}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-all",
                  selectedGenre === "all"
                    ? "bg-white text-[#0B0D10]"
                    : "border border-white/[0.1] bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white"
                )}
              >
                All
              </button>
              {genres.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(genre)}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-all",
                    selectedGenre === genre
                      ? "bg-white text-[#0B0D10]"
                      : "border border-white/[0.1] bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white"
                  )}
                >
                  {genre}
                </button>
              ))}
            </div>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort releases"
            className="rounded-full border border-white/[0.1] bg-[#14171C] px-3.5 py-1.5 text-xs font-medium text-slate-200 outline-none transition-colors hover:border-white/25 focus:border-blue-400/50"
          >
            <option value="popular">Most Viewed</option>
            <option value="newest">Newest</option>
            <option value="longest">Longest</option>
          </select>
        </div>
      </div>

      {/* Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredVideos.map((video) => (
          <Link
            key={video.id}
            href={`/watch/${video.id}`}
            className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#14171C] transition-all duration-300 hover:-translate-y-1 hover:border-white/[0.18] hover:shadow-[0_24px_50px_-24px_rgba(0,0,0,0.85)]"
          >
            <div className="relative aspect-video w-full overflow-hidden bg-black">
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

              {/* Hover play button */}
              <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#0B0D10] shadow-xl transition-transform duration-300 group-hover:scale-105">
                  <Play className="h-4 w-4 fill-[#0B0D10] translate-x-[1px]" />
                </span>
              </div>

              {video.categoryName && (
                <span className="absolute left-2.5 top-2.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-0.5 text-[10px] font-medium text-slate-100 backdrop-blur-md">
                  {video.categoryName}
                </span>
              )}

              {!video.isPublicGuest && (
                <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-black/60 px-2 py-0.5 text-[10px] font-medium text-amber-200 backdrop-blur-md">
                  <Lock className="h-2.5 w-2.5" />
                  Members
                </span>
              )}

              <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-sm">
                {formatDuration(video.durationSeconds)}
              </span>
            </div>

            <div className="flex flex-1 flex-col gap-1.5 p-4">
              <h3 className="line-clamp-1 text-sm font-semibold text-white transition-colors group-hover:text-blue-300">
                {video.title}
              </h3>
              <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
                {video.description || "Independent premiere on KOSMC Stream."}
              </p>
              <div className="mt-auto flex items-center justify-between pt-2.5 text-[11px] text-slate-400 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3 w-3" />
                  {formatViews(video.viewsCount)} views
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
