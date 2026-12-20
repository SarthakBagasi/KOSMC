import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock } from "lucide-react";
import { canViewVideo } from "@/lib/access";
import { getCurrentDbUser } from "@/lib/auth";
import {
  getVideoWithDetails,
  listUserWatchlistIds,
  listWatchFeedVideos,
  type WatchFeedVideo,
} from "@/lib/queries";
import { uuidParamSchema } from "@/lib/validation";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { WatchFeed } from "@/components/WatchFeed";

export const dynamic = "force-dynamic";

interface WatchPageProps {
  params: Promise<{ id: string }>;
}

export default async function WatchPage({ params }: WatchPageProps) {
  const { id } = await params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const [video, currentUser] = await Promise.all([
    getVideoWithDetails(parsedId.data),
    getCurrentDbUser(),
  ]);

  if (!video) {
    notFound();
  }

  const access = canViewVideo(
    currentUser ? { id: currentUser.id, role: currentUser.role } : null,
    {
      creatorId: video.creatorId,
      status: video.status,
      isPublicGuest: video.isPublicGuest,
    }
  );

  if (!access.allowed) {
    return (
      <div className="flex min-h-screen flex-col bg-[#0B0D10]">
        <SiteHeader />
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
          <div className="mb-5">
            <Link
              href="/browse"
              className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 transition-colors hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Catalog
            </Link>
          </div>
          <div className="flex flex-col items-center justify-center rounded-3xl border border-white/[0.08] bg-[#14171C] px-6 py-20 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-500/30 bg-blue-500/10 text-blue-400">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="text-2xl font-bold text-white">
              {access.status === 401
                ? "Members-Only Premiere"
                : "Access Restricted"}
            </h1>
            <p className="mt-2 max-w-md text-sm text-slate-400">
              {access.reason}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {access.status === 401 ? (
                <>
                  <Link
                    href="/sign-in"
                    className="rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/sign-up?role=audience"
                    className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5"
                  >
                    Join Free
                  </Link>
                </>
              ) : (
                <Link
                  href="/browse"
                  className="rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600"
                >
                  Browse Public Videos
                </Link>
              )}
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const [watchlistIds, nextVideos] = await Promise.all([
    currentUser ? listUserWatchlistIds(currentUser.id) : Promise.resolve([]),
    // Draft previews stay as a single video (never mixed into the scroll feed)
    video.status === "published"
      ? listWatchFeedVideos({
          excludeVideoId: video.id,
          categoryId: video.categoryId,
          isAuthenticated: Boolean(currentUser),
          limit: 15,
        })
      : Promise.resolve([]),
  ]);

  const initialSlide: WatchFeedVideo = {
    id: video.id,
    title: video.title,
    description: video.description,
    thumbnailUrl: video.thumbnailUrl,
    durationSeconds: video.durationSeconds,
    categoryName: video.categoryName,
    viewsCount: video.viewsCount,
    status: video.status,
    isPublicGuest: video.isPublicGuest,
    createdAt: video.createdAt,
    creatorId: video.creatorId,
    creatorName: video.creatorName,
    creatorAvatarUrl: video.creatorAvatarUrl,
    creatorBio: video.creatorBio,
  };

  return (
    <div className="flex min-h-screen flex-col overflow-hidden bg-[#0B0D10]">
      <SiteHeader />
      <WatchFeed
        videos={[initialSlide, ...nextVideos]}
        isAuthenticated={Boolean(currentUser)}
        watchlistIds={watchlistIds}
      />
    </div>
  );
}
