"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Loader2,
  MessageSquare,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { cn, formatDate, getInitials } from "@/lib/utils";

export interface CommentDTO {
  id: string;
  body: string;
  createdAt: string;
  userId: string;
  authorName: string;
  authorAvatarUrl: string | null;
  authorRole: "creator" | "audience";
  isOwner: boolean;
}

interface CommentsDrawerProps {
  open: boolean;
  onClose: () => void;
  videoId: string;
  videoTitle: string;
  isAuthenticated: boolean;
  onRequireAuth: () => void;
  onCountChange: (count: number) => void;
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return formatDate(iso);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDate(iso);
}

export function CommentsDrawer({
  open,
  onClose,
  videoId,
  videoTitle,
  isAuthenticated,
  onRequireAuth,
  onCountChange,
}: CommentsDrawerProps) {
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest">("newest");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<string>("");
  const [focused, setFocused] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const sortedComments = useMemo(() => {
    if (sortOrder === "newest") return comments;
    return [...comments].reverse();
  }, [comments, sortOrder]);

  useEffect(() => {
    if (!open) return;

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError(null);

    fetch(`/api/videos/${videoId}/comments`, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "Unable to load comments.");
        return data as { comments: CommentDTO[] };
      })
      .then((data) => {
        if (!active) return;
        setComments(data.comments);
        onCountChange(data.comments.length);
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        if (active) setError(err?.message || "Unable to load comments.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [open, videoId, onCountChange]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }

    const body = draft.trim();
    if (!body) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/videos/${videoId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = await res.json();
      if (res.status === 401) {
        onRequireAuth();
        return;
      }
      if (!res.ok) throw new Error(data?.error || "Could not post comment.");
      const next = [data.comment as CommentDTO, ...comments];
      setComments(next);
      onCountChange(next.length);
      setDraft("");
      setFocused(false);
      toast.success("Comment posted");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not post comment."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(commentId: string) {
    setDeletingId(commentId);
    try {
      const res = await fetch(
        `/api/videos/${videoId}/comments/${commentId}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Could not delete comment.");
      }
      const next = comments.filter((c) => c.id !== commentId);
      setComments(next);
      onCountChange(next.length);
      toast.success("Comment deleted");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete comment."
      );
    } finally {
      setDeletingId(null);
    }
  }

  if (!open) return null;

  const showComposerActions = focused || draft.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Comments for ${videoTitle}`}
    >
      {/* Subtle darkened backdrop */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close comments"
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity"
      />

      {/* Floating frosted-glass drawer sheet */}
      <aside className="relative z-10 m-0 flex h-full w-full max-w-[420px] flex-col overflow-hidden border-l border-white/[0.1] bg-[#0F1218]/90 shadow-[0_24px_80px_rgba(0,0,0,0.85)] backdrop-blur-2xl sm:my-3 sm:mr-3 sm:h-[calc(100%-1.5rem)] sm:rounded-3xl sm:border">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 pb-4 pt-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-white">
                Comments
              </h2>
              <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] font-medium tabular-nums text-slate-300">
                {comments.length}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-400">
              {videoTitle}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {comments.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setSortOrder((prev) =>
                    prev === "newest" ? "oldest" : "newest"
                  )
                }
                className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-white/20 hover:text-white"
              >
                {sortOrder === "newest" ? "Newest" : "Oldest"}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comments drawer"
              className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/[0.08] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Comments List */}
        <div
          data-lenis-prevent
          className="flex-1 overflow-y-auto px-5 pb-4"
        >
          {loading ? (
            <ul className="space-y-4 pt-2" aria-label="Loading comments">
              {[0, 1, 2].map((i) => (
                <li key={i} className="flex animate-pulse gap-3 px-1">
                  <div className="h-8 w-8 shrink-0 rounded-full bg-white/[0.08]" />
                  <div className="flex-1 space-y-2 pt-1">
                    <div className="h-3 w-32 rounded-full bg-white/[0.08]" />
                    <div className="h-3 w-full rounded-full bg-white/[0.06]" />
                    <div className="h-3 w-2/3 rounded-full bg-white/[0.05]" />
                  </div>
                </li>
              ))}
            </ul>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <p className="text-sm text-red-300">{error}</p>
            </div>
          ) : sortedComments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-slate-500">
                <MessageSquare className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-slate-200">
                Start the conversation
              </p>
              <p className="mt-1 max-w-[220px] text-xs leading-relaxed text-slate-500">
                Share a note, reaction, or question about this film.
              </p>
            </div>
          ) : (
            <ul className="space-y-1.5 pt-1">
              {sortedComments.map((comment) => {
                const isDeleting = deletingId === comment.id;
                const isCreator = comment.authorRole === "creator";

                const avatarEl = comment.authorAvatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={comment.authorAvatarUrl}
                    alt={comment.authorName}
                    className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-white/10"
                  />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500/25 to-slate-800 text-[11px] font-semibold text-white ring-1 ring-white/10">
                    {getInitials(comment.authorName)}
                  </div>
                );

                return (
                  <li
                    key={comment.id}
                    className="group flex gap-3 rounded-2xl px-2.5 py-2.5 transition-colors hover:bg-white/[0.035]"
                  >
                    {isCreator ? (
                      <Link
                        href={`/creators/${comment.userId}`}
                        className="shrink-0"
                      >
                        {avatarEl}
                      </Link>
                    ) : (
                      avatarEl
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          {isCreator ? (
                            <Link
                              href={`/creators/${comment.userId}`}
                              className="truncate text-[13px] font-semibold text-white transition-colors hover:text-blue-300"
                            >
                              {comment.authorName}
                            </Link>
                          ) : (
                            <span className="truncate text-[13px] font-semibold text-white">
                              {comment.authorName}
                            </span>
                          )}
                          {isCreator && (
                            <span className="shrink-0 rounded-full border border-blue-400/25 bg-blue-500/12 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-blue-300">
                              Creator
                            </span>
                          )}
                          <span className="shrink-0 text-[11px] text-slate-500">
                            · {formatRelativeTime(comment.createdAt)}
                          </span>
                        </div>

                        {comment.isOwner && (
                          <button
                            type="button"
                            onClick={() => handleDelete(comment.id)}
                            disabled={isDeleting}
                            aria-label="Delete comment"
                            className={cn(
                              "shrink-0 rounded-full p-1 text-slate-500 transition-colors hover:bg-red-500/15 hover:text-red-300 disabled:opacity-50",
                              "sm:opacity-0 sm:group-hover:opacity-100"
                            )}
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-slate-300">
                        {comment.body}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Sticky Bottom Composer */}
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="border-t border-white/[0.08] bg-[#0C0F14]/75 p-4 backdrop-blur-xl"
        >
          <div
            className={cn(
              "rounded-2xl border bg-white/[0.04] transition-all",
              focused
                ? "border-blue-400/45 bg-white/[0.06]"
                : "border-white/[0.1] hover:border-white/[0.18]"
            )}
          >
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onFocus={() => {
                if (!isAuthenticated) {
                  onRequireAuth();
                  return;
                }
                setFocused(true);
              }}
              onBlur={() => {
                if (!draft.trim()) setFocused(false);
              }}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  formRef.current?.requestSubmit();
                }
              }}
              rows={showComposerActions ? 2 : 1}
              maxLength={1000}
              placeholder={
                isAuthenticated
                  ? "Write a comment..."
                  : "Sign in to join the conversation"
              }
              className="w-full resize-none bg-transparent px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none"
            />

            {showComposerActions && (
              <div className="flex items-center justify-between border-t border-white/[0.06] px-3 py-2">
                <span
                  className={cn(
                    "text-[11px] tabular-nums",
                    draft.length > 900 ? "text-amber-300" : "text-slate-500"
                  )}
                >
                  {draft.length > 0 ? `${draft.length}/1000` : "Ctrl+Enter to post"}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDraft("");
                      setFocused(false);
                    }}
                    className="rounded-full px-3 py-1 text-xs font-medium text-slate-400 transition-colors hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || !draft.trim()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-[#0B0D10] transition-all hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    {submitting ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Send className="h-3 w-3" />
                    )}
                    Post
                  </button>
                </div>
              </div>
            )}
          </div>
        </form>
      </aside>
    </div>
  );
}
