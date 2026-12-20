import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { AlertCircle } from "lucide-react";
import { isClerkConfigured } from "@/lib/auth";
import { listBrowseVideos } from "@/lib/queries";
import { SiteHeader } from "@/components/SiteHeader";
import { HeroBackdropSlider } from "@/components/HeroBackdropSlider";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  const clerkReady = isClerkConfigured();
  const posters = await listBrowseVideos({ isAuthenticated: false, limit: 8 });
  const backdropImages = posters
    .map((v) => v.thumbnailUrl)
    .filter((u): u is string => Boolean(u));

  return (
    <div className="ambient-hero relative flex min-h-screen flex-col overflow-hidden">
      <HeroBackdropSlider images={backdropImages} intensity="auth" />
      <SiteHeader />
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-12">
        {clerkReady ? (
          <SignIn fallbackRedirectUrl="/onboarding" />
        ) : (
          <div className="max-w-md rounded-2xl border border-amber-500/30 bg-[#14171C] p-6 text-center">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-amber-400" />
            <h1 className="text-lg font-semibold text-white">
              Clerk Keys Not Configured
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Add your{" "}
              <code className="text-blue-300">
                NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY
              </code>{" "}
              and <code className="text-blue-300">CLERK_SECRET_KEY</code> to{" "}
              <code className="text-blue-300">.env.local</code> to enable
              sign-in.
            </p>
            <Link
              href="/browse"
              className="mt-5 inline-flex rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600"
            >
              Continue as Guest
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
