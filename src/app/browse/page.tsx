import { Suspense } from "react";
import { getCurrentDbUser } from "@/lib/auth";
import { listBrowseVideos, listCategories } from "@/lib/queries";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { BrowseCatalog } from "@/components/BrowseCatalog";
import { VideoCardSkeleton } from "@/components/VideoCardSkeleton";

export const dynamic = "force-dynamic";

interface BrowsePageProps {
  searchParams: Promise<{ error?: string; q?: string; category?: string }>;
}

export default async function BrowsePage({ searchParams }: BrowsePageProps) {
  const [{ error, q, category }, currentUser, categories] = await Promise.all([
    searchParams,
    getCurrentDbUser(),
    listCategories(),
  ]);

  const initialQuery = q?.trim() ?? "";
  const initialCategory = category?.trim() || "all";

  const initialVideos = await listBrowseVideos({
    isAuthenticated: Boolean(currentUser),
    q: initialQuery || undefined,
    categorySlug: initialCategory !== "all" ? initialCategory : undefined,
    limit: 24,
  });

  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D10]">
      <SiteHeader />
      <main
        className={`flex-1 pb-12 ${
          initialQuery || initialCategory !== "all" ? "pt-8" : "pt-0"
        }`}
      >
        <Suspense
          fallback={
            <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-3 lg:px-8 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <VideoCardSkeleton key={idx} />
              ))}
            </div>
          }
        >
          <BrowseCatalog
            initialVideos={initialVideos}
            categories={categories}
            isAuthenticated={Boolean(currentUser)}
            initialQuery={initialQuery}
            initialCategory={initialCategory}
            errorBanner={error ?? null}
          />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
