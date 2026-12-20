"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

interface HeroBackdropSliderProps {
  images: string[];
  intervalMs?: number;
  intensity?: "hero" | "auth";
}

/**
 * Full-bleed crossfading cinematic backdrop (Apple TV+ / MUBI style).
 * Cycles through unique video stills with zero tiling or repeated grids.
 */
export function HeroBackdropSlider({
  images,
  intervalMs = 6000,
  intensity = "hero",
}: HeroBackdropSliderProps) {
  const uniqueImages = Array.from(new Set(images.filter(Boolean)));
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (uniqueImages.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % uniqueImages.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [uniqueImages.length, intervalMs]);

  if (uniqueImages.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {uniqueImages.map((src, idx) => {
        const isActive = idx === activeIndex;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src}
            src={src}
            alt=""
            className={cn(
              "absolute inset-0 h-full w-full object-cover transition-all duration-[1800ms] ease-in-out",
              intensity === "hero"
                ? isActive
                  ? "scale-105 opacity-95 brightness-110 contrast-95 saturate-115"
                  : "scale-100 opacity-0"
                : isActive
                ? "scale-105 opacity-75 brightness-100 blur-[1px]"
                : "scale-100 opacity-0 blur-[1px]"
            )}
          />
        );
      })}

      {/* Gentle balanced vignette: keeps dark shadows detailed without crushing to black */}
      <div
        className={cn(
          "absolute inset-0",
          intensity === "hero"
            ? "bg-[radial-gradient(ellipse_at_center,rgba(11,13,16,0.3)_0%,rgba(11,13,16,0.16)_58%,rgba(11,13,16,0.36)_100%)]"
            : "bg-[radial-gradient(ellipse_at_center,rgba(11,13,16,0.28)_0%,rgba(11,13,16,0.5)_85%)]"
        )}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#0B0D10]/12 via-transparent via-75% to-[#0B0D10]/90" />
    </div>
  );
}
