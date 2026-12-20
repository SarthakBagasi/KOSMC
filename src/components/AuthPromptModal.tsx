"use client";

import Link from "next/link";
import { Lock, X } from "lucide-react";

interface AuthPromptModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
}

export function AuthPromptModal({
  open,
  onClose,
  title = "Sign in to continue",
  description = "Create a free KOSMC Stream account to save videos to your watchlist, unlock members-only premieres, and personalize your viewing experience.",
}: AuthPromptModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-prompt-title"
      data-testid="auth-prompt-modal"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#14171C] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          aria-label="Close modal"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-400">
          <Lock className="h-5 w-5" />
        </div>

        <h2
          id="auth-prompt-title"
          className="text-xl font-semibold tracking-tight text-white"
        >
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          {description}
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/sign-up?role=audience"
            className="inline-flex flex-1 items-center justify-center rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#0B0D10] transition-colors hover:bg-blue-50"
          >
            Join Free
          </Link>
          <Link
            href="/sign-in"
            className="inline-flex flex-1 items-center justify-center rounded-xl border border-white/[0.12] bg-white/[0.03] px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.08]"
          >
            Sign In
          </Link>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full py-1.5 text-center text-xs text-slate-500 transition-colors hover:text-slate-300"
        >
          Maybe later, keep browsing
        </button>
      </div>
    </div>
  );
}
