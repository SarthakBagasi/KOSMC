"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Film,
  Lock,
} from "lucide-react";
import type { CategoryDTO, VideoCardDTO } from "@/types";
import { cn } from "@/lib/utils";
import { HeroCarousel } from "./HeroCarousel";
import { ContinueWatchingRow } from "./ContinueWatchingRow";
import { VideoCard } from "./VideoCard";
import { VideoCardSkeleton } from "./VideoCardSkeleton";
import { EmptyState } from "./EmptyState";

type SortMode = "popular" | "newest" | "shortest" | "longest";

interface BrowseCatalogProps {
  initialVideos: VideoCardDTO[];
  categories: CategoryDTO[];
  isAuthenticated: boolean;
  initialQuery?: string;
  initialCategory?: string;
  errorBanner?: string | null;
}

export function BrowseCatalog({
  initialVideos,
  categories,
  isAuthenticated,
  initialQuery = "",
  initialCategory = "all",
  errorBanner,
}: BrowseCatalogProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("q") ?? initialQuery;
  const selectedCategory = searchParams.get("category") ?? initialCategory;

  const [videos, setVideos] = useState<VideoCardDTO[]>(initialVideos);
  const [sortBy, setSortBy] = useState<SortMode>("popular");
  const [loading, setLoading] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const isFirstRender = useRef(true);
  const topPicksRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateTopPicksBounds = useCallback(() => {
    const el = topPicksRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateTopPicksBounds();
    window.addEventListener("resize", updateTopPicksBounds);
    return () => window.removeEventListener("resize", updateTopPicksBounds);
  }, [updateTopPicksBounds, initialVideos.length]);

  function scrollTopPicks(dir: "left" | "right") {
    const el = topPicksRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "left" ? -380 : 380, behavior: "smooth" });
  }

  function selectCategory(slug: string) {
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (slug && slug !== "all") params.set("category", slug);
    const qs = params.toString();
    router.replace(qs ? `/browse?${qs}` : "/browse", { scroll: false });
  }

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setFetchError(null);

    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (selectedCategory !== "all") params.set("category", selectedCategory);

    fetch(`/api/videos?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("Could not fetch videos.");
        const data = (await res.json()) as { videos: VideoCardDTO[] };
        setVideos(data.videos ?? []);
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") {
          setFetchError("Unable to filter catalog right now. Please retry.");
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [searchQuery, selectedCategory]);

  const sortedVideos = useMemo(() => {
    const copy = [...videos];
    if (sortBy === "newest") {
      copy.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else if (sortBy === "shortest") {
      copy.sort((a, b) => a.durationSeconds - b.durationSeconds);
    } else if (sortBy === "longest") {
      copy.sort((a, b) => b.durationSeconds - a.durationSeconds);
    } else {
      copy.sort((a, b) => b.viewsCount - a.viewsCount);
    }
    return copy;
  }, [videos, sortBy]);

  const heroSlides = useMemo(() => {
    if (initialVideos.length === 0) return [];
    const seenCategories = new Set<string>();
    const picked: VideoCardDTO[] = [];

    for (const v of initialVideos) {
      const key = v.categorySlug ?? "__uncategorized";
      if (!seenCategories.has(key)) {
        seenCategories.add(key);
        picked.push(v);
      }
      if (picked.length >= 6) break;
    }

    if (picked.length < 3) {
      for (const v of initialVideos) {
        if (!picked.some((item) => item.id === v.id)) {
          picked.push(v);
        }
        if (picked.length >= 5) break;
      }
    }

    return picked;
  }, [initialVideos]);

  const topPicks = useMemo(
    () =>
      [...initialVideos]
        .sort((a, b) => b.viewsCount - a.viewsCount)
        .slice(0, 5),
    [initialVideos]
  );

  const showDiscoverySections =
    selectedCategory === "all" && !searchQuery.trim() && heroSlides.length > 0;

  return (
    <div className="space-y-12">
      {/* Full-bleed edge-to-edge Featured Categories Hero Stage */}
      {showDiscoverySections && (
        <HeroCarousel
          slides={heroSlides}
          onSelectCategory={selectCategory}
          fullBleed
        />
      )}

      <div className="mx-auto w-full max-w-7xl space-y-14 px-4 sm:px-6 lg:px-8">
        {errorBanner === "creator_only" && (
          <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              Creator Studio is restricted to Creator accounts. You are viewing
              the Audience catalog.
            </span>
          </div>
        )}

        {/* Continue Watching Row (shows automatically once user starts watching) */}
        {showDiscoverySections && (
          <ContinueWatchingRow videos={initialVideos} />
        )}

        {/* Ranked Top Picks Horizontal Rail */}
        {showDiscoverySections && topPicks.length >= 3 && (
          <section className="space-y-5">
            <div className="flex items-end justify-between gap-4 border-b border-white/[0.06] pb-4">
              <div className="flex items-center gap-3.5">
                <span
                  aria-hidden="true"
                  className="h-9 w-1 rounded-full bg-gradient-to-b from-sky-300 via-blue-500 to-indigo-500 shadow-[0_0_12px_rgba(59,130,246,0.6)]"
                />
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-white">
                    Top Picks Today
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Most watched premieres across KOSMC Stream
                  </p>
                </div>
              </div>
              <span className="hidden text-xs font-medium tabular-nums text-slate-500 sm:inline">
                Top {topPicks.length}
              </span>
            </div>

            <div className="group/picks relative">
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
                  onClick={() => scrollTopPicks("left")}
                  aria-label="Scroll top picks left"
                  className="absolute left-2 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#0B0D10]/75 text-white shadow-[0_8px_24px_rgba(0,0,0,0.6)] ring-1 ring-white/20 backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-[#0B0D10]/95 sm:flex sm:opacity-0 sm:group-hover/picks:opacity-100"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              {canScrollRight && (
                <button
                  type="button"
                  onClick={() => scrollTopPicks("right")}
                  aria-label="Scroll top picks right"
                  className="absolute right-2 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#0B0D10]/75 text-white shadow-[0_8px_24px_rgba(0,0,0,0.6)] ring-1 ring-white/20 backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-[#0B0D10]/95 sm:flex sm:opacity-0 sm:group-hover/picks:opacity-100"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}

              <div
                ref={topPicksRef}
                onScroll={updateTopPicksBounds}
                className="no-scrollbar flex gap-5 overflow-x-auto pb-3 pt-1 scroll-smooth"
              >
                {topPicks.map((video, idx) => (
                  <div key={video.id} className="w-72 shrink-0 sm:w-80">
                    <VideoCard video={video} rank={idx + 1} />
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* All Originals Grid + Sort + Category Filter Pills */}
        <section className="space-y-5">
          <div className="flex flex-col gap-3 border-b border-white/[0.06] pb-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-3.5">
              <span
                aria-hidden="true"
                className="h-9 w-1 rounded-full bg-gradient-to-b from-indigo-300 via-violet-500 to-purple-500 shadow-[0_0_12px_rgba(124,58,237,0.5)]"
              />
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-white">
                  {searchQuery.trim()
                    ? `Results for "${searchQuery.trim()}"`
                    : selectedCategory === "all"
                    ? "All Originals"
                    : categories.find((c) => c.slug === selectedCategory)?.name ??
                      "Filtered Catalog"}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  {isAuthenticated
                    ? "Showing all published public and members-only releases."
                    : "Browsing as Guest — sign in to unlock members-only premieres & watchlist."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />
              <label htmlFor="catalog-sort" className="sr-only">
                Sort videos
              </label>
              <select
                id="catalog-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
                className="rounded-xl border border-white/[0.08] bg-[#14171C] px-3 py-2 text-xs font-medium text-slate-200 transition-colors focus:border-blue-500/60 focus:outline-none"
              >
                <option value="popular">Most Popular</option>
                <option value="newest">Newest Releases</option>
                <option value="shortest">Shortest First</option>
                <option value="longest">Longest First</option>
              </select>
            </div>
          </div>

          <div
            className="no-scrollbar flex items-center gap-2.5 overflow-x-auto py-1"
            role="tablist"
            aria-label="Video categories"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === "all"}
              onClick={() => selectCategory("all")}
              className={cn(
                "shrink-0 rounded-full border px-4 py-2 text-xs font-medium transition-all",
                selectedCategory === "all"
                  ? "border-blue-400/70 bg-blue-500 text-white shadow-[0_0_20px_rgba(59,130,246,0.35)]"
                  : "border-white/[0.08] bg-[#14171C] text-slate-300 hover:border-white/25 hover:text-white"
              )}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.slug}
                onClick={() => selectCategory(cat.slug)}
                className={cn(
                  "shrink-0 rounded-full border px-4 py-2 text-xs font-medium transition-all",
                  selectedCategory === cat.slug
                    ? "border-blue-400/70 bg-blue-500 text-white shadow-[0_0_20px_rgba(59,130,246,0.35)]"
                    : "border-white/[0.08] bg-[#14171C] text-slate-300 hover:border-white/25 hover:text-white"
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {fetchError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {fetchError}
            </div>
          )}

          {loading ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <VideoCardSkeleton key={idx} />
              ))}
            </div>
          ) : sortedVideos.length === 0 ? (
            <EmptyState
              icon={Film}
              title="No videos matched your filter"
              description={
                searchQuery.trim() || selectedCategory !== "all"
                  ? "Try clearing your search query or switching to another category."
                  : "No published videos are available yet. Run the database seed or publish a video from Creator Studio."
              }
              action={
                searchQuery.trim() || selectedCategory !== "all" ? (
                  <button
                    type="button"
                    onClick={() => router.replace("/browse", { scroll: false })}
                    className="rounded-xl bg-blue-500 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600"
                  >
                    Reset filters
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {sortedVideos.map((video) => (
                <VideoCard key={video.id} video={video} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
