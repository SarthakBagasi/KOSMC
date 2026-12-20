import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getRoleHomePath } from "@/lib/access";
import { getCurrentDbUser, isClerkConfigured } from "@/lib/auth";
import { SiteHeader } from "@/components/SiteHeader";
import { OnboardingClient } from "@/components/OnboardingClient";

export const dynamic = "force-dynamic";

interface OnboardingPageProps {
  searchParams: Promise<{ role?: string }>;
}

export default async function OnboardingPage({
  searchParams,
}: OnboardingPageProps) {
  if (!isClerkConfigured()) {
    redirect("/browse");
  }

  const { userId } = await auth();
  if (!userId) {
    redirect("/sign-in");
  }

  // If user already has a role locked in DB, redirect directly to their home vertical
  const existingDbUser = await getCurrentDbUser();
  if (existingDbUser) {
    redirect(getRoleHomePath(existingDbUser.role));
  }

  const clerkUser = await currentUser();
  const defaultName =
    [clerkUser?.firstName, clerkUser?.lastName]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    clerkUser?.username ||
    "";

  const { role } = await searchParams;
  const initialRole =
    role === "creator" || role === "audience" ? role : null;

  return (
    <div className="ambient-hero flex min-h-screen flex-col">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <OnboardingClient
          initialRole={initialRole}
          defaultName={defaultName}
        />
      </main>
    </div>
  );
}
