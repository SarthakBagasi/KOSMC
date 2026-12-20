"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Compass,
  Eye,
  Lock,
  Play,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import type { VideoCardDTO } from "@/types";
import { cn, formatDuration, formatViews } from "@/lib/utils";
import { SpotlightCard } from "./SpotlightCard";

const ROLE_TABS = [
  {
    id: "creator" as const,
    label: "Creator Studio",
    icon: Clapperboard,
    tagline: "Own your releases from rough cut to global premiere.",
    cta: "Launch Creator Studio",
    href: "/sign-up?role=creator",
    bullets: [
      "Direct browser uploads to private Upstash Blob (MP4/WebM + artwork)",
      "Live progress, cancel, retry & instant draft-to-publish toggle",
      "Granular Guest vs. Members-Only visibility controls",
      "Dedicated metrics for total videos, drafts, published & views",
    ],
  },
  {
    id: "audience" as const,
    label: "Audience Pass",
    icon: Play,
    tagline: "Discover originals with zero clutter and instant scroll-feed watch.",
    cta: "Join Free as Audience",
    href: "/sign-up?role=audience",
    bullets: [
      "Vertical scroll-snap watch feed with auto-pause & URL sync",
      "Unlock members-only premieres hidden from unauthenticated guests",
      "Save films to your personal Watchlist queue across devices",
      "Follow independent creators and explore their full filmography",
    ],
  },
  {
    id: "guest" as const,
    label: "Guest Preview",
    icon: Compass,
    tagline: "Start watching public releases immediately — no account needed.",
    cta: "Explore Public Catalog",
    href: "/browse",
    bullets: [
      "Browse the horizontal featured categories carousel",
      "Search titles & creators instantly with Ctrl+K / Cmd+K",
      "Stream public guest releases in crisp HTML5 playback",
      "View verified creator channel pages & published catalogs",
    ],
  },
];

interface LandingInteractiveProps {
  previewVideos: VideoCardDTO[];
}

export function LandingInteractive({ previewVideos }: LandingInteractiveProps) {
  const [activeRole, setActiveRole] = useState<"creator" | "audience" | "guest">(
    "creator"
  );
  const stripRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const currentTab =
    ROLE_TABS.find((t) => t.id === activeRole) ?? ROLE_TABS[0];
  const sampleVideo = previewVideos[0] ?? null;

  const updateScrollBounds = useCallback(() => {
    const el = stripRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollBounds();
    window.addEventListener("resize", updateScrollBounds);
    return () => window.removeEventListener("resize", updateScrollBounds);
  }, [updateScrollBounds, previewVideos.length]);

  function scrollStrip(dir: "left" | "right") {
    const el = stripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "left" ? -380 : 380, behavior: "smooth" });
  }

  return (
    <div className="space-y-24">
      {/* Three Cinematic Interactive Entry Pass Cards */}
      <section
        aria-label="Choose how to enter KOSMC Stream"
        className="relative grid gap-6 md:grid-cols-3"
      >
        {/* Subtle balanced ambient color glows behind each card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-10 -inset-y-12 -z-10 grid grid-cols-1 gap-6 md:grid-cols-3"
        >
          <div className="rounded-full bg-blue-500/20 blur-3xl" />
          <div className="rounded-full bg-purple-500/35 blur-3xl" />
          <div className="rounded-full bg-cyan-500/20 blur-3xl" />
        </div>
        {[
          {
            title: "Join as a Creator",
            description:
              "Launch your studio, upload masters directly to Upstash Blob, control guest visibility, and publish premieres.",
            cta: "Start Creating",
            href: "/sign-up?role=creator",
            icon: Clapperboard,
            badge: "Creator Studio",
            perks: ["Direct Upload", "Analytics", "Draft Control"],
            poster: previewVideos[0]?.thumbnailUrl ?? null,
            tint: "from-blue-950/90 via-[#0E1320]/88 to-[#0B0D10]/96",
            borderHover:
              "border-blue-500/40 group-hover:border-blue-400/80 group-hover:shadow-[0_28px_70px_-20px_rgba(59,130,246,0.45)]",
            iconStyle:
              "border-blue-400/45 bg-blue-500/25 text-blue-200 shadow-[0_0_24px_rgba(59,130,246,0.35)]",
            badgeStyle: "border-blue-400/35 bg-blue-500/20 text-blue-200",
            ctaStyle:
              "bg-white/[0.08] text-white ring-1 ring-inset ring-white/15 group-hover:bg-gradient-to-r group-hover:from-blue-500 group-hover:to-sky-500 group-hover:ring-white/30 group-hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_0_28px_rgba(59,130,246,0.6)]",
            arrowWrapStyle: "bg-white/20 text-white group-hover:bg-white/30",
          },
          {
            title: "Join as an Audience",
            description:
              "Unlock members-only cuts, build your personal watchlist, follow directors, and stream ad-free originals.",
            cta: "Join Free",
            href: "/sign-up?role=audience",
            icon: Play,
            badge: "Full Access",
            perks: ["Members-Only", "Watchlist", "Zero Ads"],
            poster: previewVideos[1]?.thumbnailUrl ?? null,
            tint: "from-indigo-950/90 via-[#121122]/88 to-[#0B0D10]/96",
            borderHover:
              "border-indigo-400/35 group-hover:border-indigo-400/75 group-hover:shadow-[0_28px_70px_-20px_rgba(99,102,241,0.4)]",
            iconStyle:
              "border-indigo-400/40 bg-indigo-500/25 text-indigo-200 shadow-[0_0_24px_rgba(99,102,241,0.3)]",
            badgeStyle: "border-indigo-400/30 bg-indigo-500/20 text-indigo-200",
            ctaStyle:
              "bg-white/[0.08] text-white ring-1 ring-inset ring-white/15 group-hover:bg-gradient-to-r group-hover:from-indigo-500 group-hover:to-violet-400 group-hover:ring-white/30 group-hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_0_28px_rgba(124,58,237,0.6)]",
            arrowWrapStyle: "bg-white/20 text-white group-hover:bg-white/30",
          },
          {
            title: "Continue as Guest",
            description:
              "Explore public premieres and creator profiles instantly — no account required to start watching.",
            cta: "Browse Catalog",
            href: "/browse",
            icon: Compass,
            badge: "Instant Preview",
            perks: ["No Sign-Up", "Public Films", "Creator Pages"],
            poster: previewVideos[2]?.thumbnailUrl ?? null,
            tint: "from-cyan-950/90 via-[#0E171D]/88 to-[#0B0D10]/96",
            borderHover:
              "border-sky-400/25 group-hover:border-sky-400/70 group-hover:shadow-[0_28px_70px_-20px_rgba(56,189,248,0.35)]",
            iconStyle:
              "border-sky-400/40 bg-sky-500/20 text-sky-200 shadow-[0_0_24px_rgba(56,189,248,0.28)]",
            badgeStyle: "border-sky-400/30 bg-sky-500/15 text-sky-200",
            ctaStyle:
              "bg-white/[0.08] text-white ring-1 ring-inset ring-white/15 group-hover:bg-gradient-to-r group-hover:from-cyan-500 group-hover:to-teal-400 group-hover:ring-white/30 group-hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_0_28px_rgba(6,182,212,0.58)]",
            arrowWrapStyle: "bg-white/20 text-white group-hover:bg-white/30",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.href} href={card.href} className="group block h-full">
              <SpotlightCard
                className={cn(
                  "relative flex h-full min-h-[290px] flex-col overflow-hidden rounded-3xl border bg-[#111419] p-7 transition-all duration-300 ease-out group-hover:-translate-y-1.5",
                  card.borderHover
                )}
              >
                {/* Cinematic photography backdrop with subtle zoom on hover */}
                {card.poster && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={card.poster}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45 brightness-90 saturate-125 transition-transform duration-700 ease-out group-hover:scale-110 group-hover:opacity-60"
                  />
                )}
                {/* Color-graded cinema scrim */}
                <div
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-0 bg-gradient-to-br",
                    card.tint
                  )}
                />

                <div className="relative z-10 flex h-full flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={cn(
                        "flex h-12 w-12 items-center justify-center rounded-2xl border backdrop-blur-md transition-transform duration-300 group-hover:scale-110",
                        card.iconStyle
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span
                      className={cn(
                        "rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur-md",
                        card.badgeStyle
                      )}
                    >
                      {card.badge}
                    </span>
                  </div>

                  <h2 className="mt-6 text-2xl font-bold tracking-tight text-white drop-shadow-sm">
                    {card.title}
                  </h2>
                  <p className="mt-2.5 flex-1 text-sm leading-relaxed text-slate-200/85">
                    {card.description}
                  </p>

                  {/* Feature micro-chips */}
                  <div className="mt-5 flex flex-wrap gap-1.5">
                    {card.perks.map((perk) => (
                      <span
                        key={perk}
                        className="rounded-lg border border-white/10 bg-black/35 px-2.5 py-1 text-[10px] font-medium text-slate-200 backdrop-blur-sm"
                      >
                        {perk}
                      </span>
                    ))}
                  </div>

                  <div
                    className={cn(
                      "mt-6 flex h-11 w-full items-center justify-center gap-2.5 rounded-full px-5 text-[13px] font-semibold tracking-wide backdrop-blur-md transition-all duration-300 group-hover:scale-[1.015]",
                      card.ctaStyle
                    )}
                  >
                    <span>{card.cta}</span>
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full transition-all duration-300 group-hover:translate-x-0.5",
                        card.arrowWrapStyle
                      )}
                    >
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </div>
              </SpotlightCard>
            </Link>
          );
        })}
      </section>

      {/* Now Streaming Horizontal Showcase */}
      {previewVideos.length > 0 && (
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4 border-b border-white/[0.06] pb-4">
            <div className="flex items-center gap-3.5">
              <span
                aria-hidden="true"
                className="h-9 w-1 rounded-full bg-gradient-to-b from-sky-300 via-blue-500 to-indigo-500 shadow-[0_0_12px_rgba(59,130,246,0.6)]"
              />
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    Now Streaming
                  </h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-400/25">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {previewVideos.length} Live
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Handpicked independent releases ready to watch immediately
                </p>
              </div>
            </div>

            <Link
              href="/browse"
              className="group inline-flex shrink-0 items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 text-xs font-semibold text-slate-200 ring-1 ring-white/12 transition-all duration-200 hover:bg-white/[0.08] hover:text-white hover:ring-blue-400/40"
            >
              <span>View all</span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 transition-all duration-200 group-hover:translate-x-0.5 group-hover:bg-blue-500 group-hover:text-white">
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          </div>

          <div className="group/strip relative">
            {/* Soft edge fade masks */}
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

            {/* Side overlay scroll buttons — only visible when scrollable in that direction */}
            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollStrip("left")}
                aria-label="Scroll left"
                className="absolute left-2 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#0B0D10]/75 text-white shadow-[0_8px_24px_rgba(0,0,0,0.6)] ring-1 ring-white/20 backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-[#0B0D10]/95 sm:flex sm:opacity-0 sm:group-hover/strip:opacity-100"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollStrip("right")}
                aria-label="Scroll right"
                className="absolute right-2 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#0B0D10]/75 text-white shadow-[0_8px_24px_rgba(0,0,0,0.6)] ring-1 ring-white/20 backdrop-blur-md transition-all duration-200 hover:scale-105 hover:bg-[#0B0D10]/95 sm:flex sm:opacity-0 sm:group-hover/strip:opacity-100"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}

            <div
              ref={stripRef}
              onScroll={updateScrollBounds}
              className="no-scrollbar flex gap-5 overflow-x-auto pb-3 pt-1 scroll-smooth"
            >
              {previewVideos.map((video) => (
                <Link
                  key={video.id}
                  href={`/watch/${video.id}`}
                  className="group relative w-[82vw] max-w-[300px] shrink-0 overflow-hidden rounded-2xl bg-[#14171C] ring-1 ring-white/[0.08] transition-all duration-300 ease-out hover:-translate-y-1.5 hover:ring-white/25 hover:shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] sm:w-[340px] sm:max-w-none"
                >
                  <div className="relative aspect-video w-full overflow-hidden">
                    {video.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={video.thumbnailUrl}
                        alt={video.title}
                        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-blue-950 to-[#0B0D10]" />
                    )}

                    {/* Balanced cinema scrim */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D10] via-[#0B0D10]/30 to-transparent opacity-90 transition-opacity duration-300 group-hover:opacity-95" />

                    {/* Top-left subtle glass category label */}
                    <span className="absolute left-3.5 top-3.5 rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] font-medium text-white/90 ring-1 ring-white/15 backdrop-blur-md">
                      {video.categoryName ?? "Original"}
                    </span>

                    {/* Centered frosted play trigger on hover */}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-all duration-300 group-hover:opacity-100">
                      <span className="flex h-12 w-12 scale-90 items-center justify-center rounded-full bg-white/90 text-[#0B0D10] shadow-[0_8px_28px_rgba(0,0,0,0.5)] backdrop-blur-sm transition-transform duration-300 group-hover:scale-100">
                        <Play className="h-5 w-5 fill-[#0B0D10] translate-x-[1px]" />
                      </span>
                    </div>

                    {/* Clean bottom metadata */}
                    <div className="absolute bottom-3.5 left-3.5 right-3.5 space-y-1">
                      <p className="truncate text-[15px] font-semibold tracking-tight text-white">
                        {video.title}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                        <span className="truncate">{video.creatorName}</span>
                        <span className="text-white/30">·</span>
                        <span className="shrink-0 tabular-nums">
                          {formatDuration(video.durationSeconds)}
                        </span>
                        <span className="text-white/30">·</span>
                        <span className="shrink-0 tabular-nums text-slate-400">
                          {formatViews(video.viewsCount)} views
                        </span>
                      </div>
                      {video.description && (
                        <p className="max-h-0 overflow-hidden text-[11px] leading-relaxed text-slate-300/90 opacity-0 transition-all duration-300 group-hover:max-h-10 group-hover:pt-0.5 group-hover:opacity-100 line-clamp-2">
                          {video.description}
                        </p>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Interactive Experience Previewer */}
      <section className="relative space-y-8">
        {/* Soft ambient aura reflecting the active role's signature color */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute -inset-x-10 bottom-0 top-24 -z-10 rounded-full opacity-35 blur-3xl transition-colors duration-700",
            activeRole === "creator"
              ? "bg-blue-600/35"
              : activeRole === "audience"
              ? "bg-purple-600/35"
              : "bg-cyan-600/35"
          )}
        />

        <div className="pt-4 text-center">
          <div
            aria-hidden="true"
            className="mx-auto mb-10 h-px max-w-md bg-gradient-to-r from-transparent via-white/15 to-transparent"
          />
          <h2 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
            Three experiences,{" "}
            <span
              className={cn(
                "bg-clip-text text-transparent transition-all duration-500",
                activeRole === "creator"
                  ? "bg-gradient-to-r from-sky-300 via-blue-400 to-blue-500"
                  : activeRole === "audience"
                  ? "bg-gradient-to-r from-indigo-300 via-violet-400 to-purple-400"
                  : "bg-gradient-to-r from-cyan-300 via-teal-300 to-sky-400"
              )}
            >
              one platform
            </span>
          </h2>
          <p className="mx-auto mt-3.5 max-w-lg text-sm leading-relaxed text-slate-400 sm:text-base">
            Preview how KOSMC Stream adapts for creators, subscribers, and
            guests.
          </p>

          {/* Sleek Borderless Color-Coded Tab Bar */}
          <div className="mt-7 inline-flex max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl bg-white/[0.04] p-1.5 ring-1 ring-white/[0.09] backdrop-blur-xl sm:rounded-full">
            {ROLE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeRole === tab.id;
              const activeClass =
                tab.id === "creator"
                  ? "bg-gradient-to-r from-blue-500 to-sky-500 text-white shadow-[0_0_24px_rgba(59,130,246,0.45)]"
                  : tab.id === "audience"
                  ? "bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-[0_0_24px_rgba(124,58,237,0.45)]"
                  : "bg-gradient-to-r from-cyan-500 to-teal-400 text-white shadow-[0_0_24px_rgba(6,182,212,0.4)]";
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveRole(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-300 sm:gap-2 sm:px-5 sm:py-2 sm:text-sm",
                    isActive
                      ? activeClass
                      : "text-slate-400 hover:bg-white/[0.06] hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <SpotlightCard
          className={cn(
            "relative overflow-hidden rounded-3xl border bg-[#111419]/90 p-6 shadow-[0_32px_90px_-28px_rgba(0,0,0,0.9)] backdrop-blur-xl transition-colors duration-500 sm:p-10",
            activeRole === "creator"
              ? "border-blue-500/25"
              : activeRole === "audience"
              ? "border-violet-500/25"
              : "border-cyan-500/25"
          )}
        >
          <div
            key={activeRole}
            className="animate-fade-up relative z-10 grid items-center gap-10 lg:grid-cols-12"
          >
            {/* Left Copy Column */}
            <div className="space-y-6 lg:col-span-5">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-10 w-1 shrink-0 rounded-full",
                    activeRole === "creator"
                      ? "bg-gradient-to-b from-sky-300 to-blue-600"
                      : activeRole === "audience"
                      ? "bg-gradient-to-b from-violet-300 to-indigo-600"
                      : "bg-gradient-to-b from-cyan-300 to-teal-600"
                  )}
                />
                <h3 className="text-2xl font-bold leading-snug tracking-tight text-white sm:text-[28px]">
                  {currentTab.tagline}
                </h3>
              </div>

              <ul className="space-y-3.5 pl-1">
                {currentTab.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-3 text-sm leading-relaxed text-slate-300"
                  >
                    <CheckCircle2
                      className={cn(
                        "mt-0.5 h-4 w-4 shrink-0",
                        activeRole === "creator"
                          ? "text-blue-400"
                          : activeRole === "audience"
                          ? "text-violet-400"
                          : "text-cyan-400"
                      )}
                    />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={currentTab.href}
                className={cn(
                  "group/cta inline-flex h-11 items-center gap-3 rounded-full bg-white/[0.08] pl-5 pr-1.5 text-[13px] font-semibold text-white ring-1 ring-inset ring-white/15 backdrop-blur-md transition-all duration-300",
                  activeRole === "creator"
                    ? "hover:bg-gradient-to-r hover:from-blue-500 hover:to-sky-500 hover:shadow-[0_0_28px_rgba(59,130,246,0.55)]"
                    : activeRole === "audience"
                    ? "hover:bg-gradient-to-r hover:from-indigo-500 hover:to-violet-400 hover:shadow-[0_0_28px_rgba(124,58,237,0.55)]"
                    : "hover:bg-gradient-to-r hover:from-cyan-500 hover:to-teal-400 hover:shadow-[0_0_28px_rgba(6,182,212,0.55)]"
                )}
              >
                <span>{currentTab.cta}</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition-all duration-300 group-hover/cta:translate-x-0.5 group-hover/cta:bg-white/25">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </div>

            {/* Right Rich Cinema Preview Frame */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-white/[0.1] bg-[#0B0D10] shadow-[0_24px_70px_rgba(0,0,0,0.7)]">
                {/* Subtle Window Chrome */}
                <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.02] px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                    <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">
                    {activeRole === "creator"
                      ? "kosmc.stream / creator"
                      : activeRole === "audience"
                      ? "kosmc.stream / watch"
                      : "kosmc.stream / browse"}
                  </span>
                  <span className="w-10" />
                </div>

                <div className="p-5 lg:flex lg:h-[320px] lg:flex-col lg:justify-center">
                  {activeRole === "creator" && (
                    <div className="space-y-4">
                      {/* Live catalog thumbnails row */}
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
                        {previewVideos.slice(0, 3).map((v, i) => (
                          <div
                            key={v.id}
                            className="relative aspect-video overflow-hidden rounded-xl border border-white/10"
                          >
                            {v.thumbnailUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={v.thumbnailUrl}
                                alt={v.title}
                                className="h-full w-full object-cover"
                              />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                            <span
                              className={cn(
                                "absolute left-2 top-2 rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide backdrop-blur-md",
                                i < 2
                                  ? "bg-emerald-500/25 text-emerald-200"
                                  : "bg-amber-500/25 text-amber-200"
                              )}
                            >
                              {i < 2 ? "Live" : "Draft"}
                            </span>
                            <p className="absolute bottom-1.5 left-2 right-2 truncate text-[10px] font-semibold text-white">
                              {v.title}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* Sleek Direct Upload Row */}
                      <div className="flex items-center gap-4 rounded-xl border border-blue-500/25 bg-blue-500/[0.06] p-4">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/20 text-blue-300">
                          <UploadCloud className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="truncate font-semibold text-white">
                              director_cut_final.mp4
                            </span>
                            <span className="shrink-0 tabular-nums text-blue-300">
                              82%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                            <div className="h-full w-[82%] rounded-full bg-gradient-to-r from-blue-500 to-sky-300" />
                          </div>
                        </div>
                      </div>

                      {/* Compact Analytics Strip */}
                      <div className="grid grid-cols-3 gap-2.5">
                        {[
                          { label: "Total Views", value: "48.2K" },
                          { label: "Published", value: "12" },
                          { label: "Drafts", value: "3" },
                        ].map((stat) => (
                          <div
                            key={stat.label}
                            className="rounded-xl border border-white/[0.06] bg-[#14171C] px-3 py-2.5 text-center"
                          >
                            <p className="text-base font-bold tabular-nums text-white">
                              {stat.value}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              {stat.label}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeRole === "audience" && (
                    <div className="flex flex-col gap-3.5 lg:h-full">
                      <div className="relative aspect-video overflow-hidden rounded-xl border border-white/10 lg:aspect-auto lg:min-h-0 lg:flex-1">
                        {sampleVideo?.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={sampleVideo.thumbnailUrl}
                            alt={sampleVideo.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full bg-gradient-to-br from-indigo-950 to-slate-900" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-[#0B0D10] shadow-xl">
                            <Play className="h-5 w-5 fill-[#0B0D10] translate-x-[1px]" />
                          </span>
                        </div>
                        <div className="absolute bottom-3 left-3.5 right-3.5 space-y-2">
                          <div className="flex items-end justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-white">
                                {sampleVideo?.title ?? "Echoes of Meridian"}
                              </p>
                              <p className="inline-flex items-center gap-2 text-[11px] text-slate-300">
                                <Eye className="h-3 w-3" />
                                {formatViews(sampleVideo?.viewsCount ?? 18420)}{" "}
                                views · {sampleVideo?.creatorName ?? "Aria Vance"}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/85 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                              <Bookmark className="h-3 w-3 fill-white" />
                              Saved
                            </span>
                          </div>
                          {/* Fake scrubber bar */}
                          <div className="h-1 w-full overflow-hidden rounded-full bg-white/20">
                            <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-indigo-400 to-violet-300" />
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#14171C] px-4 py-2.5 text-xs">
                        <span className="text-slate-300">
                          Scroll down to stream the next premiere
                        </span>
                        <span className="rounded-md bg-violet-500/20 px-2 py-0.5 font-semibold tabular-nums text-violet-200">
                          1 / 7
                        </span>
                      </div>
                    </div>
                  )}

                  {activeRole === "guest" && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        {previewVideos.slice(0, 2).map((v) => (
                          <div
                            key={v.id}
                            className="relative aspect-video overflow-hidden rounded-xl border border-white/10"
                          >
                            {v.thumbnailUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={v.thumbnailUrl}
                                alt={v.title}
                                className="h-full w-full object-cover"
                              />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                            <span className="absolute left-2 top-2 rounded-full bg-cyan-500/25 px-2 py-0.5 text-[9px] font-semibold uppercase text-cyan-200 backdrop-blur-md">
                              Public
                            </span>
                            <p className="absolute bottom-2 left-2.5 right-2.5 truncate text-xs font-semibold text-white">
                              {v.title}
                            </p>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#14171C] px-4 py-3 text-xs">
                        <span className="inline-flex items-center gap-2 text-slate-200">
                          <ShieldCheck className="h-4 w-4 text-cyan-400" />
                          Instant playback with no sign-up
                        </span>
                        <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                          Open
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-amber-500/20 bg-amber-500/[0.05] px-4 py-3 text-xs">
                        <span className="inline-flex items-center gap-2 text-amber-200">
                          <Lock className="h-3.5 w-3.5" />
                          Members-only cuts & Watchlist
                        </span>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                          Free account
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </SpotlightCard>
      </section>
    </div>
  );
}
