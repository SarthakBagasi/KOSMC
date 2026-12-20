"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Edit3,
  ExternalLink,
  Eye,
  Film,
  Globe,
  LayoutGrid,
  List,
  Lock,
  Play,
  Plus,
  Search,
  Trash2,
  UserRound,
} from "lucide-react";
import type { CreatorMetrics, CreatorVideoDTO } from "@/types";
import { cn, formatDate, formatDuration, formatViews } from "@/lib/utils";
import { ConfirmModal } from "./ConfirmModal";

interface CreatorDashboardProps {
  creatorId: string;
  initialVideos: CreatorVideoDTO[];
  initialMetrics: CreatorMetrics;
  subscribersCount: number;
  totalLikes: number;
}

type SortKey = "newest" | "views" | "title";

export function CreatorDashboard({
  creatorId,
  initialVideos,
  initialMetrics,
  subscribersCount,
  totalLikes,
}: CreatorDashboardProps) {
  const [videos, setVideos] = useState<CreatorVideoDTO[]>(initialVideos);
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");
  const [sortBy, setSortBy] = useState<SortKey>("newest");
  const [viewMode, setViewMode] = useState<"list" | "grid">("grid");
  const [studioQuery, setStudioQuery] = useState("");
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CreatorVideoDTO | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const metrics: CreatorMetrics = {
    totalVideos: videos.length || initialMetrics.totalVideos,
    publishedVideos: videos.filter((v) => v.status === "published").length,
    draftVideos: videos.filter((v) => v.status === "draft").length,
    totalViews: videos.reduce((sum, v) => sum + v.viewsCount, 0),
  };

  const filteredVideos = useMemo(() => {
    const q = studioQuery.trim().toLowerCase();
    const list = videos.filter((v) => {
      const statusOk = filter === "all" ? true : v.status === filter;
      const queryOk =
        !q ||
        v.title.toLowerCase().includes(q) ||
        (v.categoryName ?? "").toLowerCase().includes(q);
      return statusOk && queryOk;
    });

    if (sortBy === "views") {
      list.sort((a, b) => b.viewsCount - a.viewsCount);
    } else if (sortBy === "title") {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      list.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    }
    return list;
  }, [videos, filter, studioQuery, sortBy]);

  async function handleToggleStatus(video: CreatorVideoDTO) {
    const nextStatus = video.status === "published" ? "draft" : "published";
    setTogglingId(video.id);
    try {
      const res = await fetch(`/api/videos/${video.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || "Unable to update status.");
        return;
      }
      setVideos((prev) =>
        prev.map((item) =>
          item.id === video.id ? { ...item, status: nextStatus } : item
        )
      );
      toast.success(
        nextStatus === "published"
          ? `"${video.title}" is now live.`
          : `"${video.title}" moved to drafts.`
      );
    } catch {
      toast.error("Network error while updating video status.");
    } finally {
      setTogglingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/videos/${pendingDelete.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data?.error || "Failed to delete video.");
        return;
      }
      setVideos((prev) => prev.filter((item) => item.id !== pendingDelete.id));
      toast.success(`Deleted "${pendingDelete.title}".`);
      setPendingDelete(null);
    } catch {
      toast.error("Network error while deleting video.");
    } finally {
      setDeleting(false);
    }
  }

  const statItems: Array<{ label: string; value: string; accent?: string }> = [
    { label: "Total Views", value: formatViews(metrics.totalViews) },
    { label: "Subscribers", value: formatViews(subscribersCount) },
    { label: "Likes", value: formatViews(totalLikes) },
    { label: "Videos", value: String(metrics.totalVideos) },
    {
      label: "Live",
      value: String(metrics.publishedVideos),
      accent: "text-emerald-400",
    },
    {
      label: "Drafts",
      value: String(metrics.draftVideos),
      accent: "text-amber-300",
    },
  ];

  const filterCounts = {
    all: videos.length,
    published: metrics.publishedVideos,
    draft: metrics.draftVideos,
  };

  return (
    <div className="space-y-9">
      {/* Clean Editorial Studio Header */}
      <header className="flex flex-col gap-5 border-b border-white/[0.08] pb-8 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="h-7 w-1 rounded-full bg-blue-500"
            />
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Studio
            </h1>
          </div>
          <p className="max-w-xl text-sm leading-relaxed text-slate-400">
            Manage your releases, track audience engagement, and publish new
            premieres.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/creators/${creatorId}`}
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
          >
            <UserRound className="h-4 w-4" />
            View Channel
          </Link>
          <Link
            href="/creator/videos/new"
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0B0D10] transition-all hover:scale-[1.02] hover:bg-blue-50 active:scale-[0.98]"
          >
            <Plus className="h-4 w-4" />
            Upload Video
          </Link>
        </div>
      </header>

      {/* Open Unboxed Channel Stats */}
      <section
        aria-label="Channel analytics"
        className="flex flex-wrap items-baseline justify-between gap-x-10 gap-y-6 border-b border-white/[0.06] pb-8"
      >
        {statItems.map((item) => (
          <div key={item.label} className="min-w-[84px]">
            <div className="flex items-baseline gap-2">
              <span
                className={cn(
                  "text-3xl font-bold tracking-tight tabular-nums text-white",
                  item.accent
                )}
              >
                {item.value}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-400">
              {item.label}
            </p>
          </div>
        ))}
      </section>

      {/* Toolbar: Status Pills, Search, Sort & Layout Switcher */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
          {(["all", "published", "draft"] as const).map((tab) => {
            const active = filter === tab;
            const label =
              tab === "all"
                ? "All"
                : tab === "published"
                ? "Published"
                : "Drafts";
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all",
                  active
                    ? "bg-white text-[#0B0D10]"
                    : "border border-white/[0.1] bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white"
                )}
              >
                {label} ({filterCounts[tab]})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-initial">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={studioQuery}
              onChange={(e) => setStudioQuery(e.target.value)}
              placeholder="Search releases..."
              aria-label="Search your videos"
              className="w-full rounded-full border border-white/[0.1] bg-[#14171C] py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 outline-none transition-colors focus:border-blue-400/50"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort releases"
            className="rounded-full border border-white/[0.1] bg-[#14171C] px-3.5 py-1.5 text-xs font-medium text-slate-200 outline-none transition-colors hover:border-white/25 focus:border-blue-400/50"
          >
            <option value="newest">Recently Updated</option>
            <option value="views">Most Viewed</option>
            <option value="title">Title A–Z</option>
          </select>

          <div className="inline-flex rounded-full border border-white/[0.1] bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={cn(
                "rounded-full p-1.5 transition-colors",
                viewMode === "grid"
                  ? "bg-white/15 text-white"
                  : "text-slate-400 hover:text-slate-200"
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              className={cn(
                "rounded-full p-1.5 transition-colors",
                viewMode === "list"
                  ? "bg-white/15 text-white"
                  : "text-slate-400 hover:text-slate-200"
              )}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Content Grid / List */}
      {filteredVideos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#14171C]/60 px-6 py-20 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.1] bg-white/[0.04] text-slate-400">
            <Film className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold text-white">
            {filter === "all" && !studioQuery.trim()
              ? "No releases yet"
              : "No matching releases"}
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-slate-400">
            {filter === "all" && !studioQuery.trim()
              ? "Upload your first video to launch your KOSMC Stream catalog."
              : "Try clearing your search or switching status filters."}
          </p>
          <Link
            href="/creator/videos/new"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0B0D10] transition-all hover:scale-[1.02] hover:bg-blue-50"
          >
            <Plus className="h-4 w-4" />
            Upload Video
          </Link>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredVideos.map((video) => (
            <article
              key={video.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#14171C] transition-all duration-300 hover:-translate-y-1 hover:border-white/[0.18] hover:shadow-[0_24px_50px_-24px_rgba(0,0,0,0.85)]"
            >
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
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-slate-500">
                    <Film className="h-7 w-7" />
                  </div>
                )}

                <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#0B0D10] shadow-xl">
                    <Play className="h-4 w-4 fill-[#0B0D10] translate-x-[1px]" />
                  </span>
                </div>

                <div className="absolute left-2.5 right-2.5 top-2.5 flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-md",
                      video.status === "published"
                        ? "border-emerald-400/35 bg-black/60 text-emerald-300"
                        : "border-amber-400/35 bg-black/60 text-amber-200"
                    )}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        video.status === "published"
                          ? "bg-emerald-400"
                          : "bg-amber-300"
                      )}
                    />
                    {video.status === "published" ? "Live" : "Draft"}
                  </span>

                  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/60 px-2 py-0.5 text-[10px] text-slate-200 backdrop-blur-md">
                    {video.isPublicGuest ? (
                      <>
                        <Globe className="h-2.5 w-2.5 text-slate-300" />
                        Public
                      </>
                    ) : (
                      <>
                        <Lock className="h-2.5 w-2.5 text-slate-300" />
                        Members
                      </>
                    )}
                  </span>
                </div>

                <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white backdrop-blur-sm">
                  {formatDuration(video.durationSeconds)}
                </span>
              </Link>

              <div className="flex flex-1 flex-col p-4">
                <Link
                  href={`/watch/${video.id}`}
                  className="truncate text-sm font-semibold text-white transition-colors group-hover:text-blue-300"
                >
                  {video.title}
                </Link>

                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Eye className="h-3 w-3" />
                    {formatViews(video.viewsCount)}
                  </span>
                  {video.categoryName && <span>{video.categoryName}</span>}
                  <span>{formatDate(video.updatedAt)}</span>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-3">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(video)}
                    disabled={togglingId === video.id}
                    className={cn(
                      "flex-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50",
                      video.status === "published"
                        ? "border-white/[0.12] bg-white/[0.04] text-slate-200 hover:border-amber-400/40 hover:bg-amber-500/10 hover:text-amber-200"
                        : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                    )}
                  >
                    {video.status === "published" ? "Unpublish" : "Publish"}
                  </button>

                  <Link
                    href={`/creator/videos/${video.id}/edit`}
                    aria-label={`Edit ${video.title}`}
                    title="Edit"
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/[0.1] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </Link>

                  <button
                    type="button"
                    onClick={() => setPendingDelete(video)}
                    aria-label={`Delete ${video.title}`}
                    title="Delete"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.1] text-slate-400 transition-colors hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#14171C]/70">
          {filteredVideos.map((video) => (
            <div
              key={video.id}
              className="group flex flex-col gap-4 p-4 transition-colors hover:bg-white/[0.03] md:flex-row md:items-center"
            >
              <Link
                href={`/watch/${video.id}`}
                className="relative aspect-video w-full shrink-0 overflow-hidden rounded-xl bg-black md:w-40"
              >
                {video.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    className="h-full w-full object-cover brightness-105 transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-600">
                    <Film className="h-6 w-6" />
                  </div>
                )}
                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                  {formatDuration(video.durationSeconds)}
                </span>
              </Link>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-[11px] font-semibold",
                      video.status === "published"
                        ? "text-emerald-300"
                        : "text-amber-300"
                    )}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        video.status === "published"
                          ? "bg-emerald-400"
                          : "bg-amber-300"
                      )}
                    />
                    {video.status === "published" ? "Live" : "Draft"}
                  </span>
                  <span className="text-white/20">·</span>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                    {video.isPublicGuest ? (
                      <>
                        <Globe className="h-3 w-3" />
                        Public
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" />
                        Members
                      </>
                    )}
                  </span>
                  {video.categoryName && (
                    <>
                      <span className="text-white/20">·</span>
                      <span className="text-[11px] text-slate-400">
                        {video.categoryName}
                      </span>
                    </>
                  )}
                </div>

                <Link
                  href={`/watch/${video.id}`}
                  className="block truncate text-sm font-semibold text-white transition-colors group-hover:text-blue-300"
                >
                  {video.title}
                </Link>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums">
                  <span>{formatViews(video.viewsCount)} views</span>
                  <span>Updated {formatDate(video.updatedAt)}</span>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleStatus(video)}
                  disabled={togglingId === video.id}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50",
                    video.status === "published"
                      ? "border-white/[0.12] bg-white/[0.04] text-slate-200 hover:border-amber-400/40 hover:bg-amber-500/10 hover:text-amber-200"
                      : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                  )}
                >
                  {video.status === "published" ? "Unpublish" : "Publish"}
                </button>
                <Link
                  href={`/watch/${video.id}`}
                  title="Preview"
                  aria-label={`Preview ${video.title}`}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.1] text-slate-400 transition-colors hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href={`/creator/videos/${video.id}/edit`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/[0.1] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => setPendingDelete(video)}
                  aria-label={`Delete ${video.title}`}
                  title="Delete"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.1] text-slate-400 transition-colors hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete this video?"
        description={
          pendingDelete
            ? `"${pendingDelete.title}" and any associated Upstash Blob media objects will be permanently deleted. This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Video"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setPendingDelete(null)}
      />
    </div>
  );
}
