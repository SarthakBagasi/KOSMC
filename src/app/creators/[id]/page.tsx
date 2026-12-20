import { notFound } from "next/navigation";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/db";
import { subscriptions } from "@/db/schema";
import { getCurrentDbUser } from "@/lib/auth";
import { getPublicCreatorProfile } from "@/lib/queries";
import { formatDate, formatViews, getInitials } from "@/lib/utils";
import { uuidParamSchema } from "@/lib/validation";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { CreatorSubscribeButton } from "@/components/CreatorSubscribeButton";
import { CreatorReleases } from "@/components/CreatorReleases";

export const dynamic = "force-dynamic";

interface CreatorProfilePageProps {
  params: Promise<{ id: string }>;
}

export default async function CreatorProfilePage({
  params,
}: CreatorProfilePageProps) {
  const { id } = await params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const currentUser = await getCurrentDbUser();
  const profile = await getPublicCreatorProfile(
    parsedId.data,
    Boolean(currentUser)
  );
  if (!profile) {
    notFound();
  }

  const { creator, videos } = profile;

  const [subsCountRes, isSubscribedRes] = await Promise.all([
    db
      .select({ value: count() })
      .from(subscriptions)
      .where(eq(subscriptions.creatorId, creator.id)),
    currentUser
      ? db
          .select({ subscriberId: subscriptions.subscriberId })
          .from(subscriptions)
          .where(
            and(
              eq(subscriptions.creatorId, creator.id),
              eq(subscriptions.subscriberId, currentUser.id)
            )
          )
          .limit(1)
      : Promise.resolve([]),
  ]);

  const subscribersCount = Number(subsCountRes[0]?.value ?? 0);
  const isSubscribed = isSubscribedRes.length > 0;
  const isSelf = Boolean(currentUser && currentUser.id === creator.id);

  const totalViews = videos.reduce((sum, v) => sum + v.viewsCount, 0);
  const featured = [...videos].sort((a, b) => b.viewsCount - a.viewsCount)[0];
  const bannerThumb = featured?.thumbnailUrl ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D10]">
      <SiteHeader />

      <main className="relative flex-1">
        {/* Seamless full-bleed ambient backdrop from the creator's top release */}
        {bannerThumb && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[360px] overflow-hidden"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bannerThumb}
              alt=""
              className="h-full w-full scale-110 object-cover opacity-32 blur-2xl brightness-105 saturate-125"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0B0D10]/40 via-[#0B0D10]/75 to-[#0B0D10]" />
          </div>
        )}

        <div className="relative mx-auto w-full max-w-7xl space-y-12 px-4 pb-16 pt-12 sm:px-6 lg:px-8">
          {/* Editorial Channel Header */}
          <header className="flex flex-col gap-6 border-b border-white/[0.08] pb-10 md:flex-row md:items-end md:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              {creator.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={creator.avatarUrl}
                  alt={creator.fullName}
                  className="h-24 w-24 shrink-0 rounded-full object-cover shadow-2xl ring-2 ring-white/15"
                />
              ) : (
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/30 to-slate-800 text-3xl font-bold text-white shadow-2xl ring-2 ring-white/15">
                  {getInitials(creator.fullName)}
                </div>
              )}

              <div className="min-w-0 space-y-2">
                <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  {creator.fullName}
                </h1>

                <p className="max-w-xl text-sm leading-relaxed text-slate-300">
                  {creator.bio || "Independent filmmaker on KOSMC Stream."}
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs font-medium tabular-nums text-slate-400">
                  <span>
                    <strong className="font-semibold text-white">
                      {formatViews(subscribersCount)}
                    </strong>{" "}
                    {subscribersCount === 1 ? "subscriber" : "subscribers"}
                  </span>
                  <span className="h-1 w-1 rounded-full bg-white/20" />
                  <span>
                    <strong className="font-semibold text-white">
                      {videos.length}
                    </strong>{" "}
                    {videos.length === 1 ? "release" : "releases"}
                  </span>
                  <span className="h-1 w-1 rounded-full bg-white/20" />
                  <span>
                    <strong className="font-semibold text-white">
                      {formatViews(totalViews)}
                    </strong>{" "}
                    views
                  </span>
                  <span className="h-1 w-1 rounded-full bg-white/20" />
                  <span>Joined {formatDate(creator.createdAt)}</span>
                </div>
              </div>
            </div>

            <div className="shrink-0">
              <CreatorSubscribeButton
                creatorId={creator.id}
                creatorName={creator.fullName}
                initialSubscribed={isSubscribed}
                initialCount={subscribersCount}
                isAuthenticated={Boolean(currentUser)}
                isSelf={isSelf}
              />
            </div>
          </header>

          {/* Interactive Published Releases */}
          <CreatorReleases videos={videos} />
        </div>
      </main>

      <Footer />
    </div>
  );
}
