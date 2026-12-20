"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

/**
 * Global smooth-scrolling provider powered by Lenis.
 * - Enabled across all standard vertical-scrolling pages (`/`, `/browse`,
 *   `/watchlist`, `/profile`, `/creator/*`, `/creators/*`, auth pages).
 * - Automatically paused on `/watch/*` so the full-viewport vertical
 *   scroll-snap video feed stays crisp and never fights Lenis.
 * - Respects `prefers-reduced-motion: reduce`.
 */
export function SmoothScroll() {
  const pathname = usePathname();
  const isWatchFeed = pathname?.startsWith("/watch/");

  useEffect(() => {
    if (isWatchFeed) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.5,
    });

    // Ensure navigation to a new page starts at the top cleanly
    lenis.scrollTo(0, { immediate: true });

    let rafId = 0;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [isWatchFeed, pathname]);

  return null;
}
