import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentDbUser, isClerkConfigured } from "@/lib/auth";
import { listCategories } from "@/lib/queries";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { VideoForm } from "@/components/VideoForm";

export const dynamic = "force-dynamic";

export default async function NewVideoPage() {
  if (!isClerkConfigured()) {
    redirect("/sign-in?redirect_url=/creator/videos/new");
  }

  const currentUser = await getCurrentDbUser();
  if (!currentUser) {
    redirect("/onboarding");
  }
  if (currentUser.role !== "creator") {
    redirect("/browse?error=creator_only");
  }

  const categories = await listCategories();

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D10]">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 pb-16 pt-10 sm:px-6 lg:px-8">
        <header className="space-y-4 border-b border-white/[0.08] pb-7">
          <Link
            href="/creator"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Studio
          </Link>

          <div className="space-y-1.5">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="h-7 w-1 rounded-full bg-blue-500"
              />
              <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Upload Video
              </h1>
            </div>
            <p className="max-w-xl text-sm text-slate-400">
              Add your film, artwork, and visibility settings — preview how it
              appears in the catalog before going live.
            </p>
          </div>
        </header>

        <VideoForm mode="create" categories={categories} />
      </main>
      <Footer />
    </div>
  );
}
