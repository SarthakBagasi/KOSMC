import { redirect } from "next/navigation";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { subscriptions, videoLikes, videos as videosTable } from "@/db/schema";
import { getCurrentDbUser, isClerkConfigured } from "@/lib/auth";
import { listCreatorVideos } from "@/lib/queries";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { CreatorDashboard } from "@/components/CreatorDashboard";

export const dynamic = "force-dynamic";

export default async function CreatorStudioPage() {
  if (!isClerkConfigured()) {
    redirect("/sign-in?redirect_url=/creator");
  }

  const currentUser = await getCurrentDbUser();
  if (!currentUser) {
    redirect("/onboarding");
  }

  if (currentUser.role !== "creator") {
    redirect("/browse?error=creator_only");
  }

  const [{ videos, metrics }, subsRes, likesRes] = await Promise.all([
    listCreatorVideos(currentUser.id),
    db
      .select({ value: count() })
      .from(subscriptions)
      .where(eq(subscriptions.creatorId, currentUser.id)),
    db
      .select({ value: count() })
      .from(videoLikes)
      .innerJoin(videosTable, eq(videoLikes.videoId, videosTable.id))
      .where(eq(videosTable.creatorId, currentUser.id)),
  ]);

  const subscribersCount = Number(subsRes[0]?.value ?? 0);
  const totalLikes = Number(likesRes[0]?.value ?? 0);

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D10]">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-16 pt-10 sm:px-6 lg:px-8">
        <CreatorDashboard
          creatorId={currentUser.id}
          initialVideos={videos}
          initialMetrics={metrics}
          subscribersCount={subscribersCount}
          totalLikes={totalLikes}
        />
      </main>
      <Footer />
    </div>
  );
}
