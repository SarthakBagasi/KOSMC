import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { AlertCircle } from "lucide-react";
import { isClerkConfigured } from "@/lib/auth";
import { listBrowseVideos } from "@/lib/queries";
import { SiteHeader } from "@/components/SiteHeader";
import { HeroBackdropSlider } from "@/components/HeroBackdropSlider";

export const dynamic = "force-dynamic";

interface SignUpPageProps {
  searchParams: Promise<{ role?: string }>;
}

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const [{ role }, posters] = await Promise.all([
    searchParams,
    listBrowseVideos({ isAuthenticated: false, limit: 8 }),
  ]);
  const backdropImages = posters
    .map((v) => v.thumbnailUrl)
    .filter((u): u is string => Boolean(u));

  const chosenRole =
    role === "creator" || role === "audience" ? role : undefined;
  const redirectTarget = chosenRole
    ? `/onboarding?role=${chosenRole}`
    : "/onboarding";
  const clerkReady = isClerkConfigured();

  return (
    <div className="ambient-hero relative flex min-h-screen flex-col overflow-hidden">
      <HeroBackdropSlider images={backdropImages} intensity="auth" />
      <SiteHeader />
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center gap-5 px-4 py-12">
        {chosenRole && (
          <div className="rounded-full border border-blue-400/40 bg-blue-500/15 px-4 py-1.5 text-xs font-medium text-blue-200 shadow-[0_0_20px_rgba(59,130,246,0.2)] backdrop-blur-md">
            Creating a{" "}
            <span className="font-semibold capitalize text-white">
              {chosenRole}
            </span>{" "}
            pass — role will be locked on the next step.
          </div>
        )}

        {clerkReady ? (
          <SignUp
            forceRedirectUrl={redirectTarget}
            fallbackRedirectUrl={redirectTarget}
          />
        ) : (
          <div className="max-w-md rounded-2xl border border-amber-500/30 bg-[#14171C] p-6 text-center">
            <AlertCircle className="mx-auto mb-3 h-8 w-8 text-amber-400" />
            <h1 className="text-lg font-semibold text-white">
              Clerk Keys Not Configured
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Add your Clerk keys to{" "}
              <code className="text-blue-300">.env.local</code> to enable
              registration.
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
