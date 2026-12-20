import Link from "next/link";
import { redirect } from "next/navigation";
import { count, eq } from "drizzle-orm";
import { ArrowUpRight, Bookmark, Clapperboard, Compass, Lock } from "lucide-react";
import { db } from "@/db";
import { subscriptions } from "@/db/schema";
import { getCurrentDbUser, isClerkConfigured } from "@/lib/auth";
import { listCreatorVideos, listUserWatchlist } from "@/lib/queries";
import { formatDate, formatViews, getInitials } from "@/lib/utils";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { ProfileForm } from "@/components/ProfileForm";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  if (!isClerkConfigured()) {
    redirect("/sign-in?redirect_url=/profile");
  }

  const currentUser = await getCurrentDbUser();
  if (!currentUser) {
    redirect("/onboarding");
  }

  const isCreator = currentUser.role === "creator";

  const [watchlistVideos, creatorStats, subsRes] = await Promise.all([
    listUserWatchlist(currentUser.id),
    isCreator ? listCreatorVideos(currentUser.id) : Promise.resolve(null),
    isCreator
      ? db
          .select({ value: count() })
          .from(subscriptions)
          .where(eq(subscriptions.creatorId, currentUser.id))
      : Promise.resolve([]),
  ]);

  const subscribersCount = Number(subsRes[0]?.value ?? 0);

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D10]">
      <SiteHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-10 px-4 pb-16 pt-12 sm:px-6 lg:px-8">
        {/* Seamless Editorial Profile Header */}
        <header className="flex flex-col gap-6 border-b border-white/[0.08] pb-9 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            {currentUser.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentUser.avatarUrl}
                alt={currentUser.fullName}
                className="h-20 w-20 shrink-0 rounded-full object-cover ring-2 ring-white/15"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/30 to-slate-800 text-2xl font-bold text-white ring-2 ring-white/15">
                {getInitials(currentUser.fullName)}
              </div>
            )}

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="truncate text-3xl font-bold tracking-tight text-white">
                  {currentUser.fullName}
                </h1>
                <span className="rounded-full border border-white/[0.12] bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium capitalize text-slate-300">
                  {currentUser.role}
                </span>
              </div>

              <p className="text-sm text-slate-400">{currentUser.email}</p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs font-medium tabular-nums text-slate-400">
                <span>
                  <strong className="font-semibold text-white">
                    {watchlistVideos.length}
                  </strong>{" "}
                  saved
                </span>
                {creatorStats && (
                  <>
                    <span className="h-1 w-1 rounded-full bg-white/20" />
                    <span>
                      <strong className="font-semibold text-white">
                        {formatViews(subscribersCount)}
                      </strong>{" "}
                      {subscribersCount === 1 ? "subscriber" : "subscribers"}
                    </span>
                    <span className="h-1 w-1 rounded-full bg-white/20" />
                    <span>
                      <strong className="font-semibold text-white">
                        {creatorStats.metrics.publishedVideos}
                      </strong>{" "}
                      live
                    </span>
                    <span className="h-1 w-1 rounded-full bg-white/20" />
                    <span>
                      <strong className="font-semibold text-white">
                        {formatViews(creatorStats.metrics.totalViews)}
                      </strong>{" "}
                      views
                    </span>
                  </>
                )}
                <span className="h-1 w-1 rounded-full bg-white/20" />
                <span>Joined {formatDate(currentUser.createdAt)}</span>
              </div>
            </div>
          </div>

          {isCreator && (
            <Link
              href={`/creators/${currentUser.id}`}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-white/30 hover:bg-white/[0.08] hover:text-white"
            >
              View Channel
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </header>

        {/* Main Content */}
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <ProfileForm
              initialProfile={{
                id: currentUser.id,
                fullName: currentUser.fullName,
                email: currentUser.email,
                role: currentUser.role,
                bio: currentUser.bio,
                avatarUrl: currentUser.avatarUrl,
                createdAt: currentUser.createdAt.toISOString(),
              }}
            />
          </div>

          {/* Open Right Rail: Account Access & Shortcuts */}
          <aside className="space-y-8 lg:col-span-4">
            <section className="space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Account Access
              </h2>
              <ul className="divide-y divide-white/[0.06] text-xs">
                <li className="flex items-center justify-between py-2.5">
                  <span className="text-slate-300">Members-only premieres</span>
                  <span className="font-medium text-emerald-400">Enabled</span>
                </li>
                <li className="flex items-center justify-between py-2.5">
                  <span className="text-slate-300">Personal Watchlist</span>
                  <span className="font-medium text-emerald-400">Enabled</span>
                </li>
                <li className="flex items-center justify-between py-2.5">
                  <span className="text-slate-300">Likes & Comments</span>
                  <span className="font-medium text-emerald-400">Enabled</span>
                </li>
                <li className="flex items-center justify-between py-2.5">
                  <span className="text-slate-300">Creator Studio</span>
                  <span
                    className={
                      isCreator
                        ? "font-medium text-blue-300"
                        : "inline-flex items-center gap-1 text-slate-500"
                    }
                  >
                    {!isCreator && <Lock className="h-3 w-3" />}
                    {isCreator ? "Enabled" : "Creator only"}
                  </span>
                </li>
              </ul>
            </section>

            <section className="space-y-3 border-t border-white/[0.06] pt-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Quick Links
              </h2>
              <div className="flex flex-col gap-1">
                <Link
                  href="/browse"
                  className="group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/[0.04] hover:text-white"
                >
                  <span className="flex items-center gap-2.5">
                    <Compass className="h-4 w-4 text-slate-400 group-hover:text-white" />
                    Browse Catalog
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-600 transition-colors group-hover:text-slate-300" />
                </Link>
                <Link
                  href="/watchlist"
                  className="group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/[0.04] hover:text-white"
                >
                  <span className="flex items-center gap-2.5">
                    <Bookmark className="h-4 w-4 text-slate-400 group-hover:text-white" />
                    Watchlist
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-600 transition-colors group-hover:text-slate-300" />
                </Link>
                {isCreator && (
                  <Link
                    href="/creator"
                    className="group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-blue-300 transition-colors hover:bg-blue-500/10 hover:text-blue-200"
                  >
                    <span className="flex items-center gap-2.5">
                      <Clapperboard className="h-4 w-4" />
                      Creator Studio
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-60 transition-opacity group-hover:opacity-100" />
                  </Link>
                )}
              </div>
            </section>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
