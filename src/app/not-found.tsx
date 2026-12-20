import Link from "next/link";
import { Film } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0B0D10]">
      <SiteHeader />
      <main className="flex flex-1 flex-col items-center justify-center px-4 py-20 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-500/25 bg-blue-500/10 text-blue-400">
          <Film className="h-6 w-6" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Page not found
        </h1>
        <p className="mt-2 max-w-md text-sm text-slate-400">
          The video, creator profile, or route you requested does not exist or
          is no longer available.
        </p>
        <div className="mt-6 flex gap-3">
          <Link
            href="/browse"
            className="rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600"
          >
            Browse Catalog
          </Link>
          <Link
            href="/"
            className="rounded-xl border border-white/10 px-5 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5"
          >
            Home
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
