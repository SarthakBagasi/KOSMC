import { notFound, redirect } from "next/navigation";
import { canManageVideo } from "@/lib/access";
import { getCurrentDbUser, isClerkConfigured } from "@/lib/auth";
import { getVideoWithDetails, listCategories } from "@/lib/queries";
import { uuidParamSchema } from "@/lib/validation";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { VideoForm } from "@/components/VideoForm";

export const dynamic = "force-dynamic";

interface EditVideoPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditVideoPage({ params }: EditVideoPageProps) {
  if (!isClerkConfigured()) {
    redirect("/sign-in");
  }

  const currentUser = await getCurrentDbUser();
  if (!currentUser) {
    redirect("/onboarding");
  }
  if (currentUser.role !== "creator") {
    redirect("/browse?error=creator_only");
  }

  const { id } = await params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) {
    notFound();
  }

  const [video, categories] = await Promise.all([
    getVideoWithDetails(parsedId.data),
    listCategories(),
  ]);

  if (!video) {
    notFound();
  }

  const access = canManageVideo(
    { id: currentUser.id, role: currentUser.role },
    { creatorId: video.creatorId }
  );
  if (!access.allowed) {
    redirect("/creator");
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D10]">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">
            Creator Studio
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
            Edit Video
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Update metadata, replace media assets, or adjust guest playback
            permissions.
          </p>
        </div>

        <VideoForm mode="edit" categories={categories} initialVideo={video} />
      </main>
      <Footer />
    </div>
  );
}
