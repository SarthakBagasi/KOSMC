"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Bell, BellRing, Loader2, Share2 } from "lucide-react";
import { cn, formatViews } from "@/lib/utils";
import { AuthPromptModal } from "./AuthPromptModal";

interface CreatorSubscribeButtonProps {
  creatorId: string;
  creatorName: string;
  initialSubscribed: boolean;
  initialCount: number;
  isAuthenticated: boolean;
  isSelf: boolean;
}

export function CreatorSubscribeButton({
  creatorId,
  creatorName,
  initialSubscribed,
  initialCount,
  isAuthenticated,
  isSelf,
}: CreatorSubscribeButtonProps) {
  const [subscribed, setSubscribed] = useState(initialSubscribed);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  async function handleToggle() {
    if (!isAuthenticated) {
      setAuthOpen(true);
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/creators/${creatorId}/subscribe`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setAuthOpen(true);
        return;
      }
      if (!res.ok) {
        throw new Error(data?.error || "Could not update subscription.");
      }
      setSubscribed(Boolean(data.subscribed));
      setCount(Number(data.subscribersCount ?? count));
      toast.success(
        data.subscribed
          ? `Subscribed to ${creatorName}`
          : `Unsubscribed from ${creatorName}`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not update subscription."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    const url = `${window.location.origin}/creators/${creatorId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${creatorName} on KOSMC Stream`, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Channel link copied to clipboard");
      }
    } catch {
      // Dismissed share sheet
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        {!isSelf && (
          <button
            type="button"
            onClick={handleToggle}
            disabled={busy}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-60",
              subscribed
                ? "border border-white/[0.16] bg-white/[0.08] text-white hover:bg-white/[0.14]"
                : "bg-white text-[#0B0D10] hover:scale-[1.02] hover:bg-blue-50 active:scale-[0.98]"
            )}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : subscribed ? (
              <BellRing className="h-4 w-4 text-blue-300" />
            ) : (
              <Bell className="h-4 w-4" />
            )}
            <span>{subscribed ? "Subscribed" : "Subscribe"}</span>
            {count > 0 && (
              <span
                className={cn(
                  "tabular-nums",
                  subscribed ? "text-slate-300" : "text-[#0B0D10]/70"
                )}
              >
                {formatViews(count)}
              </span>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={handleShare}
          aria-label="Share creator channel"
          title="Copy channel link"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.05] text-slate-200 backdrop-blur-md transition-all hover:border-white/30 hover:bg-white/[0.12] hover:text-white"
        >
          <Share2 className="h-4 w-4" />
        </button>
      </div>

      <AuthPromptModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        title={`Subscribe to ${creatorName}`}
        description="Sign in or create a free KOSMC Stream account to follow filmmakers and keep up with their newest releases."
      />
    </>
  );
}
