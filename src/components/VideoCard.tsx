"use client";

import Link from "next/link";
import { useRef } from "react";
import { Eye, Lock, Play } from "lucide-react";
import type { VideoCardDTO } from "@/types";
import { formatDuration, formatViews, getInitials } from "@/lib/utils";

interface VideoCardProps {
  video: VideoCardDTO;
  actionSlot?: React.ReactNode;
  rank?: number;
}

export function VideoCard({ video, actionSlot, rank }: VideoCardProps) {
  const cardRef = useRef<HTMLElement>(null);

  function handleMouseMove(e: React.MouseEvent<HTMLElement>) {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  }

  return (
    <article
      ref={cardRef}
      onMouseMove={handleMouseMove}
      className="spotlight-surface specular-edge group relative flex flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#14171C] transition-all duration-300 ease-out hover:-translate-y-1.5 hover:border-blue-500/45 hover:shadow-[0_24px_60px_-20px_rgba(59,130,246,0.28)]"
    >
      <Link
        href={`/watch/${video.id}`}
        className="relative z-10 aspect-video w-full overflow-hidden bg-[#0E1116]"
      >
        {video.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800/60 via-[#0F172A] to-blue-950/70">
            <Play className="h-10 w-10 text-blue-400/70" />
          </div>
        )}

        {/* Gradient vignette */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/10 opacity-85 transition-opacity duration-300 group-hover:opacity-95" />

        {/* Optional rank badge for Top Picks rail */}
        {typeof rank === "number" && (
          <span className="absolute left-3 bottom-2 text-4xl font-black leading-none tracking-tighter text-white/90 drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)] transition-transform duration-300 group-hover:scale-110">
            {rank}
          </span>
        )}

        {/* Center hover play trigger with ambient ring */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-all duration-300 group-hover:opacity-100">
          <span className="relative flex h-13 w-13 scale-90 items-center justify-center rounded-full bg-blue-500/95 text-white shadow-[0_0_30px_rgba(59,130,246,0.65)] ring-4 ring-blue-400/25 backdrop-blur-sm transition-transform duration-300 group-hover:scale-100">
            <Play className="h-5 w-5 fill-white translate-x-[1px]" />
          </span>
        </div>

        {/* Top badges */}
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
          {video.categoryName ? (
            <span className="rounded-lg border border-white/15 bg-black/55 px-2.5 py-0.5 text-[11px] font-medium text-slate-100 backdrop-blur-md transition-colors group-hover:border-blue-400/35">
              {video.categoryName}
            </span>
          ) : (
            <span />
          )}
          {!video.isPublicGuest && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200 backdrop-blur-md">
              <Lock className="h-2.5 w-2.5" />
              Members
            </span>
          )}
        </div>

        {/* Duration */}
        <span className="absolute bottom-2.5 right-2.5 rounded-md border border-white/10 bg-black/75 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white backdrop-blur-sm">
          {formatDuration(video.durationSeconds)}
        </span>
      </Link>

      <div className="relative z-10 flex flex-1 flex-col p-4">
        <Link href={`/watch/${video.id}`}>
          <h3 className="line-clamp-1 text-base font-semibold tracking-tight text-white transition-colors group-hover:text-blue-300">
            {video.title}
          </h3>
        </Link>
        {video.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-400 transition-colors group-hover:text-slate-300">
            {video.description}
          </p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/[0.05] pt-3 mt-3.5">
          <Link
            href={`/creators/${video.creatorId}`}
            className="flex min-w-0 items-center gap-2 text-xs text-slate-300 transition-colors hover:text-white"
          >
            {video.creatorAvatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={video.creatorAvatarUrl}
                alt={video.creatorName}
                className="h-5 w-5 shrink-0 rounded-full ring-1 ring-white/10 object-cover"
              />
            ) : (
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-500/20 text-[9px] font-semibold text-blue-300 ring-1 ring-blue-400/30">
                {getInitials(video.creatorName)}
              </span>
            )}
            <span className="truncate font-medium">{video.creatorName}</span>
          </Link>

          <div className="flex shrink-0 items-center gap-2.5">
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 tabular-nums transition-colors group-hover:text-slate-300">
              <Eye className="h-3 w-3" />
              {formatViews(video.viewsCount)}
            </span>
            {actionSlot}
          </div>
        </div>
      </div>
    </article>
  );
}
