"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Play,
} from "lucide-react";
import type { VideoCardDTO } from "@/types";
import { cn, formatDuration, formatViews } from "@/lib/utils";

interface HeroCarouselProps {
  slides: VideoCardDTO[];
  autoPlayMs?: number;
  onSelectCategory?: (slug: string) => void;
  fullBleed?: boolean;
}

export function HeroCarousel({
  slides,
  autoPlayMs = 5500,
  onSelectCategory,
  fullBleed = false,
}: HeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [cycleKey, setCycleKey] = useState(0);
  const dragStartX = useRef<number | null>(null);

  const count = slides.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;

  const goNext = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
    setCycleKey((k) => k + 1);
  }, [count]);

  const goPrev = useCallback(() => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
    setCycleKey((k) => k + 1);
  }, [count]);

  function goTo(index: number) {
    setActiveIndex(index);
    setCycleKey((k) => k + 1);
  }

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setInterval(goNext, autoPlayMs);
    return () => clearInterval(timer);
  }, [count, paused, autoPlayMs, goNext]);

  function handlePointerDown(e: React.PointerEvent) {
    dragStartX.current = e.clientX;
  }

  function handlePointerUp(e: React.PointerEvent) {
    if (dragStartX.current === null) return;
    const delta = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(delta) < 50) return;
    if (delta < 0) goNext();
    else goPrev();
  }

  if (count === 0) return null;

  return (
    <section
      aria-label="Featured categories carousel"
      className={cn(
        "group relative overflow-hidden bg-[#0B0D10]",
        fullBleed
          ? "w-full border-b border-white/[0.06]"
          : "specular-edge rounded-3xl border border-white/[0.1] bg-[#14171C] shadow-[0_32px_80px_-28px_rgba(0,0,0,0.85)]"
      )}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
    >
      {/* Horizontal sliding track */}
      <div
        className="flex transition-transform duration-700 ease-out will-change-transform"
        style={{ transform: `translateX(-${safeIndex * 100}%)` }}
      >
        {slides.map((video, idx) => (
          <div
            key={video.id}
            aria-hidden={idx !== safeIndex}
            className={cn(
              "relative w-full shrink-0 select-none overflow-hidden",
              fullBleed
                ? "min-h-[430px] sm:min-h-[540px] lg:min-h-[600px]"
                : "min-h-[370px] sm:min-h-[450px]"
            )}
          >
            {video.thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={video.thumbnailUrl}
                alt={video.title}
                draggable={false}
                className={cn(
                  "absolute inset-0 h-full w-full object-cover brightness-115 contrast-95 saturate-115 transition-transform duration-[6000ms] ease-out",
                  idx === safeIndex ? "scale-105" : "scale-100"
                )}
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-blue-950 via-[#0B0D10] to-slate-900" />
            )}

            {/* Balanced theater scrims: vivid dark photography, crisp text contrast */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#0B0D10]/85 via-[#0B0D10]/42 via-50% to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0D10]/85 via-transparent via-75% to-[#0B0D10]/18" />

            <div
              className={cn(
                "relative flex h-full flex-col justify-end",
                fullBleed
                  ? "mx-auto min-h-[430px] max-w-7xl px-4 pb-20 pt-20 sm:min-h-[540px] sm:px-6 sm:pb-24 lg:min-h-[600px] lg:px-8"
                  : "min-h-[370px] max-w-2xl p-6 pb-16 sm:min-h-[450px] sm:p-10 sm:pb-20"
              )}
            >
              <div className="max-w-2xl">
                <div className="mb-3.5 flex flex-wrap items-center gap-2">
                  {video.categoryName && (
                    <button
                      type="button"
                      onClick={() => {
                        if (video.categorySlug && onSelectCategory) {
                          onSelectCategory(video.categorySlug);
                        }
                      }}
                      className="rounded-full border border-white/20 bg-black/45 px-3 py-1 text-[11px] font-medium tracking-wide text-slate-100 backdrop-blur-md transition-colors hover:border-white/40 hover:bg-white/15"
                    >
                      {video.categoryName}
                    </button>
                  )}
                </div>

                <h1 className="text-4xl font-bold tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)] sm:text-5xl lg:text-6xl">
                  {video.title}
                </h1>
                <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-slate-200/90 sm:text-base">
                  {video.description}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-slate-300">
                  <span className="font-semibold text-white">
                    By {video.creatorName}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-blue-400" />
                    {formatDuration(video.durationSeconds)}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Eye className="h-3.5 w-3.5 text-blue-400" />
                    {formatViews(video.viewsCount)} views
                  </span>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/watch/${video.id}`}
                    tabIndex={idx === safeIndex ? 0 : -1}
                    className="inline-flex items-center gap-2.5 rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-[#0B0D10] shadow-[0_12px_32px_rgba(0,0,0,0.5)] transition-all hover:scale-[1.03] hover:bg-blue-50 active:scale-[0.98]"
                  >
                    <Play className="h-4 w-4 fill-[#0B0D10] translate-x-[1px]" />
                    Play Now
                  </Link>
                  <Link
                    href={`/creators/${video.creatorId}`}
                    tabIndex={idx === safeIndex ? 0 : -1}
                    className="inline-flex items-center rounded-xl border border-white/25 bg-white/[0.12] px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-md transition-all hover:border-white/40 hover:bg-white/[0.2]"
                  >
                    Creator Channel
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Left / Right Arrow Controls */}
      {count > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur-md transition-all hover:scale-105 hover:border-blue-400/60 hover:bg-black/80 sm:left-5 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur-md transition-all hover:scale-105 hover:border-blue-400/60 hover:bg-black/80 sm:right-5 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          {/* Bottom category pills with animated auto-advance progress fill */}
          <div
            className={cn(
              "no-scrollbar absolute bottom-5 flex items-center gap-2 overflow-x-auto",
              fullBleed
                ? "inset-x-0 mx-auto max-w-7xl px-4 sm:justify-end sm:px-6 lg:px-8"
                : "left-6 right-6 sm:left-10 sm:right-10 sm:justify-end"
            )}
          >
            {slides.map((slide, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goTo(idx)}
                  aria-label={`Show slide ${idx + 1}: ${slide.categoryName ?? slide.title}`}
                  className={cn(
                    "relative flex shrink-0 items-center gap-2 overflow-hidden rounded-full border px-3.5 py-1.5 text-[11px] font-medium backdrop-blur-md transition-all",
                    active
                      ? "border-blue-400/60 bg-blue-500/20 text-white shadow-[0_0_20px_rgba(59,130,246,0.28)]"
                      : "border-white/15 bg-black/50 text-slate-300 hover:border-white/30 hover:text-white"
                  )}
                >
                  {active && !paused && (
                    <span
                      key={cycleKey}
                      className="animate-carousel-progress pointer-events-none absolute inset-0 bg-blue-500/25"
                      style={
                        {
                          "--slide-duration": `${autoPlayMs}ms`,
                        } as React.CSSProperties
                      }
                    />
                  )}
                  <span
                    className={cn(
                      "relative z-10 h-1.5 rounded-full transition-all",
                      active ? "w-4 bg-blue-400" : "w-1.5 bg-white/40"
                    )}
                  />
                  <span className="relative z-10 max-w-[140px] truncate">
                    {slide.categoryName ?? slide.title}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
