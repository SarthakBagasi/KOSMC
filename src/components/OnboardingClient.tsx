"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Clapperboard, Loader2, Play, ShieldCheck } from "lucide-react";
import type { UserRole } from "@/types";
import { cn } from "@/lib/utils";

interface OnboardingClientProps {
  initialRole: UserRole | null;
  defaultName: string;
}

export function OnboardingClient({
  initialRole,
  defaultName,
}: OnboardingClientProps) {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<UserRole>(
    initialRole ?? "audience"
  );
  const [fullName, setFullName] = useState(defaultName);
  const [submitting, setSubmitting] = useState(false);

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: selectedRole,
          fullName: fullName.trim() || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data?.redirectTo) {
          toast.error(data.error || "Role is already assigned.");
          router.push(data.redirectTo);
          return;
        }
        toast.error(data?.error || "Unable to complete onboarding.");
        return;
      }

      toast.success(
        selectedRole === "creator"
          ? "Welcome to Creator Studio!"
          : "Welcome to KOSMC Stream!"
      );
      router.push(data.redirectTo || (selectedRole === "creator" ? "/creator" : "/browse"));
      router.refresh();
    } catch {
      toast.error("Network error during onboarding.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleConfirm}
      className="specular-edge mx-auto w-full max-w-2xl space-y-8 rounded-3xl border border-white/[0.1] bg-[#14171C]/95 p-6 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-10"
    >
      <div className="space-y-2 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-blue-300">
          <ShieldCheck className="h-3.5 w-3.5" />
          One-time Account Setup
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Choose your KOSMC Stream role
        </h1>
        <p className="text-sm text-slate-400">
          For security, your account role is locked permanently once selected.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setSelectedRole("creator")}
          className={cn(
            "flex flex-col items-start rounded-2xl border p-5 text-left transition-all duration-200",
            selectedRole === "creator"
              ? "border-blue-400 bg-blue-500/15 shadow-[0_0_28px_rgba(59,130,246,0.2)]"
              : "border-white/[0.08] bg-[#0B0D10] hover:border-white/25"
          )}
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
            <Clapperboard className="h-5 w-5" />
          </div>
          <h3 className="text-base font-semibold text-white">Creator</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Upload originals to private Upstash Blob storage, manage drafts,
            publish premieres, and track viewer metrics in Studio.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setSelectedRole("audience")}
          className={cn(
            "flex flex-col items-start rounded-2xl border p-5 text-left transition-all duration-200",
            selectedRole === "audience"
              ? "border-blue-400 bg-blue-500/15 shadow-[0_0_28px_rgba(59,130,246,0.2)]"
              : "border-white/[0.08] bg-[#0B0D10] hover:border-white/25"
          )}
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400">
            <Play className="h-5 w-5 fill-current translate-x-[1px]" />
          </div>
          <h3 className="text-base font-semibold text-white">Audience</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Stream public and members-only releases, save titles to your
            watchlist, and follow independent creators.
          </p>
        </button>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="onboarding-name"
          className="block text-sm font-medium text-slate-200"
        >
          Display Name
        </label>
        <input
          id="onboarding-name"
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
          minLength={2}
          maxLength={80}
          placeholder="Your name or studio name"
          className="w-full rounded-xl border border-white/[0.08] bg-[#0B0D10] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500/60 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:bg-blue-600 disabled:opacity-60"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        Continue as {selectedRole === "creator" ? "Creator" : "Audience Member"}
      </button>
    </form>
  );
}
