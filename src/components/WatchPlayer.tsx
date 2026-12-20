"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  Bell,
  BellRing,
  Bookmark,
  BookmarkCheck,
  Heart,
  Loader2,
  Lock,
  Maximize,
  MessageSquare,
  Minimize,
  Pause,
  Play,
  Share2,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { PlaybackResponse } from "@/types";
import {
  cn,
  formatDate,
  formatDuration,
  formatViews,
  getInitials,
} from "@/lib/utils";
import { AuthPromptModal } from "./AuthPromptModal";
import { CommentsDrawer } from "./CommentsDrawer";
import { saveWatchProgress } from "@/lib/continue-watching";

interface WatchPlayerProps {
  video: {
    id: string;
    title: string;
    description: string;
    thumbnailUrl: string | null;
    durationSeconds: number;
    categoryName: string | null;
    viewsCount: number;
    status: "draft" | "published";
    isPublicGuest: boolean;
    createdAt: string;
    creatorId: string;
    creatorName: string;
    creatorAvatarUrl: string | null;
    creatorBio: string;
  };
  isAuthenticated: boolean;
  initialInWatchlist: boolean;
  /** Whether this slide is currently visible in the watch feed. */
  isActive?: boolean;
  /** Whether this slide should fetch its signed playback stream yet. */
  shouldLoad?: boolean;
  /** Compact mode fits player + metadata + creator strip inside one viewport slide. */
  compact?: boolean;
}

export function WatchPlayer({
  video,
  isAuthenticated,
  initialInWatchlist,
  isActive = true,
  shouldLoad = true,
  compact = false,
}: WatchPlayerProps) {
  const [playback, setPlayback] = useState<PlaybackResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(shouldLoad);
  const [error, setError] = useState<{ status: number; message: string } | null>(
    null
  );
  const [retryTick, setRetryTick] = useState<number>(0);
  const [viewsCount, setViewsCount] = useState<number>(video.viewsCount);
  const [inWatchlist, setInWatchlist] = useState<boolean>(initialInWatchlist);
  const [watchlistBusy, setWatchlistBusy] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authPromptCopy, setAuthPromptCopy] = useState<{
    title: string;
    description: string;
  }>({
    title: "Save films to your Watchlist",
    description:
      "Sign in or create a free KOSMC Stream audience account to bookmark titles and return to them anytime across devices.",
  });

  // Engagement state (likes, creator subscription, comments)
  const [liked, setLiked] = useState<boolean>(false);
  const [likesCount, setLikesCount] = useState<number>(0);
  const [likeBusy, setLikeBusy] = useState<boolean>(false);
  const [subscribed, setSubscribed] = useState<boolean>(false);
  const [subscribersCount, setSubscribersCount] = useState<number>(0);
  const [subBusy, setSubBusy] = useState<boolean>(false);
  const [isOwnVideo, setIsOwnVideo] = useState<boolean>(false);
  const [commentsCount, setCommentsCount] = useState<number>(0);
  const [commentsOpen, setCommentsOpen] = useState<boolean>(false);

  // Custom player UI state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(video.durationSeconds || 0);
  const [bufferedEnd, setBufferedEnd] = useState<number>(0);
  const [volume, setVolume] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const [hoverTime, setHoverTime] = useState<{ x: number; time: number } | null>(
    null
  );

  const stageRef = useRef<HTMLDivElement>(null);
  const videoElRef = useRef<HTMLVideoElement>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewRecordedRef = useRef(false);
  const lastSavedAtRef = useRef(0);
  const resumedRef = useRef(false);

  // Fetch signed playback URL lazily once slide is active/adjacent.
  // Uses AbortController so React Strict Mode remounts cleanly re-run the fetch
  // instead of getting stuck on the loading spinner.
  useEffect(() => {
    if (!shouldLoad || playback) return;

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/videos/${video.id}/playback`, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw {
            status: res.status,
            message: data?.error || "Playback unavailable.",
          };
        }
        return data as PlaybackResponse;
      })
      .then((data) => {
        if (active) setPlayback(data);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        if (active) {
          setError({
            status: err?.status || 500,
            message: err?.message || "Unable to load video stream.",
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [shouldLoad, video.id, playback, retryTick]);

  // Fetch likes, subscription status, and comments count in one round-trip
  useEffect(() => {
    if (!shouldLoad) return;

    const controller = new AbortController();
    let active = true;

    fetch(`/api/videos/${video.id}/engagement`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          likesCount: number;
          liked: boolean;
          subscribersCount: number;
          subscribed: boolean;
          commentsCount: number;
          isOwnVideo: boolean;
        };
      })
      .then((data) => {
        if (!active || !data) return;
        setLikesCount(data.likesCount);
        setLiked(data.liked);
        setSubscribersCount(data.subscribersCount);
        setSubscribed(data.subscribed);
        setCommentsCount(data.commentsCount);
        setIsOwnVideo(data.isOwnVideo);
      })
      .catch(() => {
        // Non-blocking engagement metadata
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [shouldLoad, video.id]);

  // Pause video automatically whenever scrolled off-screen
  useEffect(() => {
    const el = videoElRef.current;
    if (!el) return;
    if (!isActive && !el.paused) {
      el.pause();
    }
  }, [isActive]);

  // Track fullscreen changes
  useEffect(() => {
    function onFsChange() {
      setIsFullscreen(document.fullscreenElement === stageRef.current);
    }
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  // Auto-hide controls while playing
  const scheduleHideControls = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    setControlsVisible(true);
    if (isPlaying) {
      hideTimerRef.current = setTimeout(() => {
        setControlsVisible(false);
      }, 2400);
    }
  }, [isPlaying]);

  useEffect(() => {
    if (!isPlaying) {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      setControlsVisible(true);
    } else {
      scheduleHideControls();
    }
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [isPlaying, scheduleHideControls]);

  const togglePlay = useCallback(() => {
    const el = videoElRef.current;
    if (!el) return;
    if (el.paused || el.ended) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, []);

  const toggleMute = useCallback(() => {
    const el = videoElRef.current;
    if (!el) return;
    if (el.muted || el.volume === 0) {
      el.muted = false;
      if (el.volume === 0) el.volume = 0.7;
      setIsMuted(false);
      setVolume(el.volume);
    } else {
      el.muted = true;
      setIsMuted(true);
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const stage = stageRef.current;
    if (!stage) return;
    try {
      if (document.fullscreenElement === stage) {
        await document.exitFullscreen();
      } else {
        await stage.requestFullscreen();
      }
    } catch {
      // Fullscreen unavailable
    }
  }, []);

  // Keyboard shortcuts for active slide (Space / M / F)
  useEffect(() => {
    if (!isActive || !playback) return;
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === "m") {
        toggleMute();
      } else if (e.key.toLowerCase() === "f") {
        toggleFullscreen();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isActive, playback, togglePlay, toggleMute, toggleFullscreen]);

  function handleLoadedMetadata() {
    const el = videoElRef.current;
    if (!el) return;
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
    if (resumedRef.current || !isActive || typeof window === "undefined") return;
    const tParam = new URLSearchParams(window.location.search).get("t");
    if (!tParam) return;
    const targetTime = Number(tParam);
    if (
      Number.isFinite(targetTime) &&
      targetTime > 0 &&
      targetTime < (el.duration || video.durationSeconds)
    ) {
      el.currentTime = targetTime;
      setCurrentTime(targetTime);
      resumedRef.current = true;
    }
  }

  function persistProgress(force = false) {
    if (video.status !== "published") return;
    const el = videoElRef.current;
    if (!el) return;
    const now = Date.now();
    if (!force && now - lastSavedAtRef.current < 4000) return;
    lastSavedAtRef.current = now;
    const total =
      Number.isFinite(el.duration) && el.duration > 0
        ? el.duration
        : video.durationSeconds;
    saveWatchProgress({
      id: video.id,
      title: video.title,
      thumbnailUrl: video.thumbnailUrl,
      creatorName: video.creatorName,
      categoryName: video.categoryName,
      durationSeconds: total,
      currentTime: el.currentTime,
    });
  }

  function handleTimeUpdate() {
    const el = videoElRef.current;
    if (!el) return;
    setCurrentTime(el.currentTime);
    if (el.buffered.length > 0) {
      setBufferedEnd(el.buffered.end(el.buffered.length - 1));
    }
    persistProgress(false);
  }

  function handleSeek(e: React.MouseEvent<HTMLDivElement>) {
    const el = videoElRef.current;
    if (!el || duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const nextTime = ratio * duration;
    el.currentTime = nextTime;
    setCurrentTime(nextTime);
    persistProgress(true);
  }

  function handleScrubHover(e: React.MouseEvent<HTMLDivElement>) {
    if (duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHoverTime({ x: ratio * 100, time: ratio * duration });
  }

  function handleVolumeChange(e: React.ChangeEvent<HTMLInputElement>) {
    const el = videoElRef.current;
    const next = Number(e.target.value);
    setVolume(next);
    setIsMuted(next === 0);
    if (el) {
      el.volume = next;
      el.muted = next === 0;
    }
  }

  async function recordViewOnce() {
    if (viewRecordedRef.current) return;
    viewRecordedRef.current = true;
    try {
      const res = await fetch(`/api/videos/${video.id}/view`, {
        method: "POST",
      });
      if (res.ok) {
        const data = (await res.json()) as { viewsCount?: number };
        if (typeof data.viewsCount === "number") {
          setViewsCount(data.viewsCount);
        }
      }
    } catch {
      // Non-blocking analytics increment
    }
  }

  function openAuthPrompt(title: string, description: string) {
    setAuthPromptCopy({ title, description });
    setAuthModalOpen(true);
  }

  async function handleToggleLike() {
    if (!isAuthenticated) {
      openAuthPrompt(
        "Like films you enjoy",
        "Sign in or create a free KOSMC Stream account to like videos and support independent creators."
      );
      return;
    }

    setLikeBusy(true);
    try {
      const res = await fetch(`/api/videos/${video.id}/like`, {
        method: "POST",
      });
      if (res.status === 401) {
        openAuthPrompt(
          "Like films you enjoy",
          "Sign in or create a free KOSMC Stream account to like videos."
        );
        return;
      }
      if (!res.ok) throw new Error("Failed to toggle like");
      const data = (await res.json()) as { liked: boolean; likesCount: number };
      setLiked(data.liked);
      setLikesCount(data.likesCount);
    } catch {
      toast.error("Could not update like. Please try again.");
    } finally {
      setLikeBusy(false);
    }
  }

  async function handleToggleSubscribe() {
    if (!isAuthenticated) {
      openAuthPrompt(
        `Subscribe to ${video.creatorName}`,
        "Sign in or create a free KOSMC Stream account to follow your favorite filmmakers and never miss a release."
      );
      return;
    }

    setSubBusy(true);
    try {
      const res = await fetch(`/api/creators/${video.creatorId}/subscribe`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        openAuthPrompt(
          `Subscribe to ${video.creatorName}`,
          "Sign in or create a free KOSMC Stream account to subscribe to creators."
        );
        return;
      }
      if (!res.ok) {
        throw new Error(data?.error || "Failed to update subscription");
      }
      setSubscribed(Boolean(data.subscribed));
      setSubscribersCount(Number(data.subscribersCount ?? 0));
      toast.success(
        data.subscribed
          ? `Subscribed to ${video.creatorName}`
          : `Unsubscribed from ${video.creatorName}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Could not update subscription."
      );
    } finally {
      setSubBusy(false);
    }
  }

  async function handleToggleWatchlist() {
    if (!isAuthenticated) {
      openAuthPrompt(
        "Save films to your Watchlist",
        "Sign in or create a free KOSMC Stream audience account to bookmark titles and return to them anytime across devices."
      );
      return;
    }

    setWatchlistBusy(true);
    try {
      if (inWatchlist) {
        const res = await fetch(`/api/watchlist/${video.id}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error("Failed to remove from watchlist");
        setInWatchlist(false);
        toast.success("Removed from your watchlist");
      } else {
        const res = await fetch("/api/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoId: video.id }),
        });
        if (res.status === 401) {
          setAuthModalOpen(true);
          return;
        }
        if (!res.ok) throw new Error("Failed to add to watchlist");
        setInWatchlist(true);
        toast.success("Added to your watchlist");
      }
    } catch {
      toast.error("Could not update your watchlist. Please try again.");
    } finally {
      setWatchlistBusy(false);
    }
  }

  async function handleShare() {
    const shareUrl = `${window.location.origin}/watch/${video.id}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: video.title, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        toast.success("Video link copied to clipboard");
      }
    } catch {
      // User dismissed native share sheet
    }
  }

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;

  return (
    <div className={cn("relative", compact ? "space-y-4" : "space-y-6")}>
      {/* Ambient cinema backlight glow sampled from video thumbnail */}
      {video.thumbnailUrl && isActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-12 -top-10 -z-10 h-[62vh] overflow-hidden opacity-25 blur-3xl transition-opacity duration-700"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={video.thumbnailUrl}
            alt=""
            className="h-full w-full scale-125 object-cover saturate-150"
          />
        </div>
      )}

      {/* Cinema Player Stage + Right Vertical Action Stack */}
      <div className="mx-auto flex w-full items-center justify-center xl:gap-5">
        {/* Cinema Player Stage */}
        <div
          ref={stageRef}
          onMouseMove={scheduleHideControls}
          onMouseLeave={() => {
            setHoverTime(null);
            if (isPlaying) setControlsVisible(false);
          }}
          className={cn(
            "group/player relative overflow-hidden rounded-3xl border border-white/[0.1] bg-[#080A0D] shadow-[0_32px_90px_-30px_rgba(0,0,0,0.9)]",
            isFullscreen
              ? "h-screen w-screen rounded-none border-0"
              : compact
              ? "aspect-video w-full max-w-[calc(56vh*16/9)]"
              : "aspect-video w-full"
          )}
        >
        {/* Blurred ambient pillarbox backdrop so portrait videos look framed, not boxed in black */}
        {video.thumbnailUrl && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={video.thumbnailUrl}
              alt=""
              className="h-full w-full scale-125 object-cover opacity-35 blur-3xl brightness-90 saturate-125"
            />
            <div className="absolute inset-0 bg-black/35" />
          </div>
        )}

        {!shouldLoad || loading ? (
          <div className="relative z-10 flex h-full w-full items-center justify-center">
            <div className="flex flex-col items-center gap-3 text-slate-200">
              <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
              <p className="text-xs font-medium tracking-wide text-slate-300">
                Loading stream...
              </p>
            </div>
          </div>
        ) : error ? (
          <div className="relative z-10 flex h-full flex-col items-center justify-center gap-4 bg-[#14171C]/95 p-6 text-center backdrop-blur-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-blue-400">
              {error.status === 401 ? (
                <Lock className="h-6 w-6" />
              ) : (
                <AlertCircle className="h-6 w-6 text-red-400" />
              )}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                {error.status === 401
                  ? "Members-Only Premiere"
                  : error.status === 403
                  ? "Access Restricted"
                  : "Playback Unavailable"}
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-400">
                {error.message}
              </p>
            </div>
            {error.status === 401 ? (
              <div className="flex gap-3">
                <Link
                  href="/sign-in"
                  className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-[#0B0D10] hover:bg-blue-50"
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up?role=audience"
                  className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-slate-200 hover:bg-white/10"
                >
                  Create Free Account
                </Link>
              </div>
            ) : error.status >= 500 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setPlayback(null);
                  setRetryTick((n) => n + 1);
                }}
                className="rounded-full border border-white/15 bg-white/10 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20"
              >
                Retry Playback
              </button>
            ) : null}
          </div>
        ) : playback ? (
          <>
            <video
              ref={videoElRef}
              key={playback.url}
              src={playback.url}
              poster={video.thumbnailUrl ?? undefined}
              playsInline
              preload="metadata"
              onClick={togglePlay}
              onDoubleClick={toggleFullscreen}
              onPlay={() => {
                setIsPlaying(true);
                recordViewOnce();
              }}
              onPause={() => {
                setIsPlaying(false);
                persistProgress(true);
              }}
              onWaiting={() => setIsBuffering(true)}
              onCanPlay={() => setIsBuffering(false)}
              onPlaying={() => setIsBuffering(false)}
              onLoadedMetadata={handleLoadedMetadata}
              onTimeUpdate={handleTimeUpdate}
              onEnded={() => {
                setIsPlaying(false);
                persistProgress(true);
              }}
              onError={() =>
                setError({
                  status: 502,
                  message:
                    "This video stream could not be played. The media source may be unreachable or in an unsupported format.",
                })
              }
              className="relative z-10 h-full w-full cursor-pointer object-contain"
            >
              Your browser does not support HTML5 video playback.
            </video>

            {/* Crisp edge-to-edge 16:9 poster overlay before playback begins */}
            {!isPlaying && currentTime === 0 && video.thumbnailUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={video.thumbnailUrl}
                alt={video.title}
                className="pointer-events-none absolute inset-0 z-[15] h-full w-full object-cover"
              />
            )}

            {/* Center play / buffering indicator */}
            {isBuffering ? (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
                <Loader2 className="h-10 w-10 animate-spin text-white/90 drop-shadow-lg" />
              </div>
            ) : !isPlaying ? (
              <button
                type="button"
                onClick={togglePlay}
                aria-label="Play video"
                className="absolute inset-0 z-20 flex items-center justify-center bg-black/15 transition-colors hover:bg-black/25"
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-2xl backdrop-blur-xl transition-transform duration-200 hover:scale-105">
                  <Play className="h-6 w-6 fill-white translate-x-[1.5px]" />
                </span>
              </button>
            ) : null}

            {/* Minimal OTT Controls Overlay */}
            <div
              className={cn(
                "absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-4 pb-3.5 pt-10 transition-opacity duration-300 sm:px-5",
                controlsVisible || !isPlaying
                  ? "opacity-100"
                  : "pointer-events-none opacity-0"
              )}
            >
              {/* Scrub Timeline */}
              <div
                onClick={handleSeek}
                onMouseMove={handleScrubHover}
                onMouseLeave={() => setHoverTime(null)}
                role="slider"
                aria-label="Seek video"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={Math.round(currentTime)}
                tabIndex={0}
                className="group/scrub relative mb-2.5 flex h-4 cursor-pointer items-center"
              >
                {hoverTime && (
                  <span
                    className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded-md bg-black/85 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white backdrop-blur-md"
                    style={{ left: `${hoverTime.x}%` }}
                  >
                    {formatDuration(Math.floor(hoverTime.time))}
                  </span>
                )}
                <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/25 transition-all group-hover/scrub:h-1.5">
                  <div
                    className="absolute inset-y-0 left-0 bg-white/35"
                    style={{ width: `${bufferedPct}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 bg-blue-400"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <span
                  className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 scale-0 rounded-full bg-white shadow-md transition-transform group-hover/scrub:scale-100"
                  style={{ left: `${progressPct}%` }}
                />
              </div>

              {/* Control Row */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 sm:gap-3.5">
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isPlaying ? "Pause" : "Play"}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4 fill-white" />
                    ) : (
                      <Play className="h-4 w-4 fill-white translate-x-[0.5px]" />
                    )}
                  </button>

                  <div className="group/vol flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={toggleMute}
                      aria-label={isMuted ? "Unmute" : "Mute"}
                      className="flex h-8 w-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="h-4 w-4" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={isMuted ? 0 : volume}
                      onChange={handleVolumeChange}
                      aria-label="Volume"
                      className="hidden h-1 w-16 cursor-pointer appearance-none rounded-full bg-white/30 accent-white sm:block"
                    />
                  </div>

                  <span className="text-xs font-medium tabular-nums text-white/90">
                    {formatDuration(Math.floor(currentTime))}
                    <span className="mx-1 text-white/45">/</span>
                    <span className="text-white/65">
                      {formatDuration(Math.floor(duration))}
                    </span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
                >
                  {isFullscreen ? (
                    <Minimize className="h-4 w-4" />
                  ) : (
                    <Maximize className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          </>
        ) : null}
        </div>

        {/* Desktop right vertical action stack — hugs the exact right edge of the video */}
        <div
          aria-label="Video actions"
          className="hidden shrink-0 flex-col items-center gap-6 self-end pb-2 xl:flex"
        >
          {/* Like */}
          <button
            type="button"
            onClick={handleToggleLike}
            disabled={likeBusy || video.status === "draft"}
            aria-label={liked ? "Unlike video" : "Like video"}
            title={liked ? "Unlike" : "Like"}
            className="group/btn flex flex-col items-center gap-1.5 text-slate-200 transition-transform duration-150 hover:scale-110 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Heart
              strokeWidth={1.75}
              className={cn(
                "h-6 w-6 transition-colors",
                liked && "fill-rose-500 text-rose-500"
              )}
            />
            <span
              className={cn(
                "text-[11px] font-semibold leading-none tabular-nums",
                liked ? "text-rose-400" : "text-slate-200"
              )}
            >
              {formatViews(likesCount)}
            </span>
          </button>

          {/* Watchlist / Save */}
          <button
            type="button"
            onClick={handleToggleWatchlist}
            disabled={watchlistBusy || video.status === "draft"}
            data-testid="watchlist-button"
            aria-label={inWatchlist ? "Remove from watchlist" : "Add to watchlist"}
            title={inWatchlist ? "In Watchlist" : "Save to Watchlist"}
            className="group/btn flex flex-col items-center gap-1.5 text-slate-200 transition-transform duration-150 hover:scale-110 hover:text-white active:scale-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {watchlistBusy ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : inWatchlist ? (
              <BookmarkCheck
                strokeWidth={1.75}
                className="h-6 w-6 text-blue-400"
              />
            ) : (
              <Bookmark strokeWidth={1.75} className="h-6 w-6" />
            )}
            <span
              className={cn(
                "text-[11px] font-semibold leading-none",
                inWatchlist ? "text-blue-400" : "text-slate-200"
              )}
            >
              {inWatchlist ? "Saved" : "Save"}
            </span>
          </button>

          {/* Comments */}
          <button
            type="button"
            onClick={() => setCommentsOpen(true)}
            aria-label="Open comments"
            title="Comments"
            className="group/btn flex flex-col items-center gap-1.5 text-slate-200 transition-transform duration-150 hover:scale-110 hover:text-white active:scale-95"
          >
            <MessageSquare
              strokeWidth={1.75}
              className={cn(
                "h-6 w-6 transition-colors",
                commentsOpen && "text-blue-400"
              )}
            />
            <span
              className={cn(
                "text-[11px] font-semibold leading-none tabular-nums",
                commentsOpen ? "text-blue-400" : "text-slate-200"
              )}
            >
              {formatViews(commentsCount)}
            </span>
          </button>

          {/* Share */}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share video"
            title="Copy link"
            className="group/btn flex flex-col items-center gap-1.5 text-slate-200 transition-transform duration-150 hover:scale-110 hover:text-white active:scale-95"
          >
            <Share2 strokeWidth={1.75} className="h-6 w-6" />
            <span className="text-[11px] font-semibold leading-none text-slate-200">
              Share
            </span>
          </button>
        </div>
      </div>

      {/* Unified Metadata & Creator Bar */}
      <div className="space-y-3 border-b border-white/[0.07] pb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1
                className={cn(
                  "font-bold tracking-tight text-white",
                  compact ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl"
                )}
              >
                {video.title}
              </h1>
              {video.categoryName && (
                <span className="rounded-full border border-white/[0.12] bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                  {video.categoryName}
                </span>
              )}
              {video.status === "draft" && (
                <span className="rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                  Draft Preview
                </span>
              )}
              {!video.isPublicGuest && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.12] bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                  <Lock className="h-3 w-3" />
                  Members Only
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 tabular-nums">
              <span>{formatViews(viewsCount)} views</span>
              <span className="h-1 w-1 rounded-full bg-white/20" />
              <span>{formatDuration(video.durationSeconds)}</span>
              <span className="h-1 w-1 rounded-full bg-white/20" />
              <span>{formatDate(video.createdAt)}</span>
            </div>
          </div>

          {/* Compact mobile/tablet fallback action row (desktop uses right vertical rail) */}
          <div className="flex flex-wrap items-center gap-2 xl:hidden">
            <button
              type="button"
              onClick={handleToggleLike}
              disabled={likeBusy || video.status === "draft"}
              aria-label={liked ? "Unlike video" : "Like video"}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold tabular-nums transition-all disabled:cursor-not-allowed disabled:opacity-50",
                liked
                  ? "border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                  : "border-white/[0.1] bg-white/[0.04] text-slate-200 hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
              )}
            >
              <Heart
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  liked && "scale-110 fill-rose-400 text-rose-400"
                )}
              />
              <span>{formatViews(likesCount)}</span>
            </button>

            <button
              type="button"
              onClick={() => setCommentsOpen(true)}
              aria-label="Open comments"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-3.5 py-2 text-xs font-semibold tabular-nums text-slate-200 transition-all hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>{formatViews(commentsCount)}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleWatchlist}
              disabled={watchlistBusy || video.status === "draft"}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50",
                inWatchlist
                  ? "border-blue-400/40 bg-blue-500/15 text-blue-200 hover:bg-blue-500/25"
                  : "border-white/[0.12] bg-white text-[#0B0D10] hover:bg-blue-50"
              )}
            >
              {watchlistBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : inWatchlist ? (
                <BookmarkCheck className="h-3.5 w-3.5 text-blue-300" />
              ) : (
                <Bookmark className="h-3.5 w-3.5" />
              )}
              {inWatchlist ? "In Watchlist" : "Watchlist"}
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label="Share video"
              title="Copy video link"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.04] text-slate-300 transition-all hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
            >
              <Share2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Creator row with Subscribe button + description */}
        <div className="flex flex-col gap-3 pt-0.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Link
              href={`/creators/${video.creatorId}`}
              className="group flex items-center gap-2.5"
            >
              {video.creatorAvatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={video.creatorAvatarUrl}
                  alt={video.creatorName}
                  className="h-8 w-8 rounded-full object-cover ring-1 ring-white/15"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-500/20 text-[11px] font-semibold text-blue-300 ring-1 ring-white/15">
                  {getInitials(video.creatorName)}
                </span>
              )}
              <div className="leading-tight">
                <p className="text-xs font-semibold text-white transition-colors group-hover:text-blue-300">
                  {video.creatorName}
                </p>
                <p className="text-[11px] tabular-nums text-slate-400">
                  {formatViews(subscribersCount)}{" "}
                  {subscribersCount === 1 ? "subscriber" : "subscribers"}
                </p>
              </div>
            </Link>

            {!isOwnVideo && (
              <button
                type="button"
                onClick={handleToggleSubscribe}
                disabled={subBusy}
                className={cn(
                  "ml-1.5 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50",
                  subscribed
                    ? "border border-white/[0.15] bg-white/[0.08] text-slate-200 hover:bg-white/[0.14]"
                    : "bg-white text-[#0B0D10] hover:bg-blue-50"
                )}
              >
                {subBusy ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : subscribed ? (
                  <BellRing className="h-3 w-3 text-blue-300" />
                ) : (
                  <Bell className="h-3 w-3" />
                )}
                {subscribed ? "Subscribed" : "Subscribe"}
              </button>
            )}
          </div>

          {video.description && (
            <p
              className={cn(
                "max-w-xl whitespace-pre-line text-xs leading-relaxed text-slate-400 sm:text-right",
                compact && "line-clamp-1"
              )}
            >
              {video.description}
            </p>
          )}
        </div>
      </div>

      <CommentsDrawer
        open={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        videoId={video.id}
        videoTitle={video.title}
        isAuthenticated={isAuthenticated}
        onRequireAuth={() =>
          openAuthPrompt(
            "Join the conversation",
            "Sign in or create a free KOSMC Stream account to post comments and discuss films with creators."
          )
        }
        onCountChange={setCommentsCount}
      />

      <AuthPromptModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        title={authPromptCopy.title}
        description={authPromptCopy.description}
      />
    </div>
  );
}
