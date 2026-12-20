import Link from "next/link";
import { redirect } from "next/navigation";
import { Play, Shuffle } from "lucide-react";
import { getCurrentDbUser, isClerkConfigured } from "@/lib/auth";
import { listUserWatchlist } from "@/lib/queries";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { WatchlistGrid } from "@/components/WatchlistGrid";

export const dynamic = "force-dynamic";

function formatTotalRuntime(totalSeconds: number): string {
  const mins = Math.round(totalSeconds / 60);
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs > 0) return `${hrs}h ${rem}m`;
  return `${rem}m`;
}

export default async function WatchlistPage() {
  if (!isClerkConfigured()) {
    redirect("/sign-in?redirect_url=/watchlist");
  }

  const currentUser = await getCurrentDbUser();
  if (!currentUser) {
    redirect("/onboarding");
  }

  const videos = await listUserWatchlist(currentUser.id);
  const totalSeconds = videos.reduce((sum, v) => sum + v.durationSeconds, 0);
  const genreCount = new Set(
    videos.map((v) => v.categoryName).filter(Boolean)
  ).size;
  const bannerThumb = videos[0]?.thumbnailUrl ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D10]">
      <SiteHeader />

      <main className="relative flex-1">
        {/* Seamless ambient backdrop sampled from the top saved title */}
        {bannerThumb && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[340px] overflow-hidden"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bannerThumb}
              alt=""
              className="h-full w-full scale-110 object-cover opacity-28 blur-3xl saturate-125"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0B0D10]/45 via-[#0B0D10]/75 to-[#0B0D10]" />
          </div>
        )}

        <div className="relative mx-auto w-full max-w-7xl space-y-10 px-4 pb-16 pt-12 sm:px-6 lg:px-8">
          {/* Editorial Header */}
          <header className="flex flex-col gap-6 border-b border-white/[0.08] pb-8 md:flex-row md:items-end md:justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="h-7 w-1 rounded-full bg-blue-500"
                />
                <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Watchlist
                </h1>
              </div>

              <p className="max-w-lg text-sm leading-relaxed text-slate-400">
                Your personal screening queue — pick up where you left off or
                discover something you saved for later.
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs font-medium text-slate-300 tabular-nums">
                <span>
                  <strong className="font-semibold text-white">
                    {videos.length}
                  </strong>{" "}
                  {videos.length === 1 ? "title" : "titles"}
                </span>
                {videos.length > 0 && (
                  <>
                    <span className="h-1 w-1 rounded-full bg-white/25" />
                    <span>
                      <strong className="font-semibold text-white">
                        {formatTotalRuntime(totalSeconds)}
                      </strong>{" "}
                      runtime
                    </span>
                    <span className="h-1 w-1 rounded-full bg-white/25" />
                    <span>
                      <strong className="font-semibold text-white">
                        {genreCount}
                      </strong>{" "}
                      {genreCount === 1 ? "genre" : "genres"}
                    </span>
                  </>
                )}
              </div>
            </div>

            {videos.length > 0 && (
              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                <Link
                  href={`/watch/${videos[0].id}`}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#0B0D10] transition-all hover:scale-[1.02] hover:bg-blue-50 active:scale-[0.98]"
                >
                  <Play className="h-3.5 w-3.5 fill-[#0B0D10] translate-x-[0.5px]" />
                  Play Next
                </Link>
                {videos.length > 1 && (
                  <Link
                    href={`/watch/${videos[videos.length - 1].id}`}
                    className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-slate-200 backdrop-blur-md transition-all hover:border-white/30 hover:bg-white/[0.1] hover:text-white"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Play Oldest
                  </Link>
                )}
              </div>
            )}
          </header>

          <WatchlistGrid initialVideos={videos} />
        </div>
      </main>

      <Footer />
    </div>
  );
}
