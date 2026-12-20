"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Globe,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  RotateCcw,
  UploadCloud,
  Video as VideoIcon,
  X,
} from "lucide-react";
import type { CategoryDTO, CreatorVideoDTO, VideoStatus } from "@/types";
import { useUpload } from "@/lib/upload-client";
import { cn, formatDuration } from "@/lib/utils";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  MAX_THUMBNAIL_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
} from "@/lib/validation";

interface VideoFormProps {
  mode: "create" | "edit";
  categories: CategoryDTO[];
  initialVideo?: CreatorVideoDTO;
}

function generateClientUuid(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function readVideoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const probe = document.createElement("video");
    probe.preload = "metadata";
    probe.onloadedmetadata = () => {
      const secs = Math.round(probe.duration);
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(secs) && secs > 0 ? secs : null);
    };
    probe.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    probe.src = url;
  });
}

export function VideoForm({ mode, categories, initialVideo }: VideoFormProps) {
  const router = useRouter();
  const videoIdRef = useRef<string>(initialVideo?.id ?? generateClientUuid());

  const [title, setTitle] = useState(initialVideo?.title ?? "");
  const [description, setDescription] = useState(
    initialVideo?.description ?? ""
  );
  const [categoryId, setCategoryId] = useState<string>(
    initialVideo?.categoryId ? String(initialVideo.categoryId) : ""
  );
  const [durationSeconds, setDurationSeconds] = useState<string>(
    initialVideo?.durationSeconds ? String(initialVideo.durationSeconds) : "120"
  );
  const [status, setStatus] = useState<VideoStatus>(
    initialVideo?.status ?? "draft"
  );
  const [isPublicGuest, setIsPublicGuest] = useState<boolean>(
    initialVideo?.isPublicGuest ?? true
  );

  const [videoKey, setVideoKey] = useState<string | null>(
    initialVideo?.videoKey ?? null
  );
  const [videoUrl, setVideoUrl] = useState<string>(initialVideo?.videoUrl ?? "");
  const [videoFileName, setVideoFileName] = useState<string | null>(null);
  const [showUrlFallback, setShowUrlFallback] = useState<boolean>(
    Boolean(initialVideo?.videoUrl && !initialVideo?.videoKey)
  );
  const [draggingVideo, setDraggingVideo] = useState<boolean>(false);

  const [thumbnailKey, setThumbnailKey] = useState<string | null>(
    initialVideo?.thumbnailKey ?? null
  );
  const initialExternalThumb =
    initialVideo?.thumbnailUrl &&
    !initialVideo.thumbnailUrl.includes(".r2.cloudflarestorage.com/")
      ? initialVideo.thumbnailUrl
      : "";
  const [thumbnailUrl, setThumbnailUrl] = useState<string>(initialExternalThumb);
  const [localThumbPreview, setLocalThumbPreview] = useState<string | null>(
    null
  );
  const [showThumbUrl, setShowThumbUrl] = useState<boolean>(
    Boolean(initialExternalThumb && !initialVideo?.thumbnailKey)
  );

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    return () => {
      if (localThumbPreview) URL.revokeObjectURL(localThumbPreview);
    };
  }, [localThumbPreview]);

  const videoUploader = useUpload("video", {
    onDone: (done) => {
      setVideoKey(done.blob.data.path);
      toast.success("Video uploaded successfully.");
    },
    onError: (failed) => {
      toast.error(failed.error.message || "Video upload failed. Please retry.");
    },
  });

  const thumbUploader = useUpload("thumbnail", {
    onDone: (done) => {
      setThumbnailKey(done.blob.data.path);
      toast.success("Thumbnail uploaded successfully.");
    },
    onError: (failed) => {
      toast.error(
        failed.error.message || "Thumbnail upload failed. Please retry."
      );
    },
  });

  const videoUpload = videoUploader.upload;
  const thumbUpload = thumbUploader.upload;
  const videoUploading = Boolean(videoUpload?.pending);
  const thumbUploading = Boolean(thumbUpload?.pending);

  async function handleSelectFile(file: File, purpose: "video" | "thumbnail") {
    const allowed =
      purpose === "video" ? ALLOWED_VIDEO_MIME_TYPES : ALLOWED_IMAGE_MIME_TYPES;
    const maxBytes =
      purpose === "video" ? MAX_VIDEO_SIZE_BYTES : MAX_THUMBNAIL_SIZE_BYTES;

    if (!(allowed as readonly string[]).includes(file.type)) {
      toast.error(
        purpose === "video"
          ? "Unsupported video format. Please choose MP4 or WebM."
          : "Unsupported image format. Please choose JPEG, PNG, or WebP."
      );
      return;
    }

    if (file.size > maxBytes) {
      toast.error(
        purpose === "video"
          ? "Video exceeds the 25 MB limit."
          : "Thumbnail exceeds the 5 MB limit."
      );
      return;
    }

    if (purpose === "video") {
      setVideoFileName(file.name);
      // Auto-populate title from filename when blank
      if (!title.trim()) {
        const cleaned = file.name
          .replace(/\.[^.]+$/, "")
          .replace(/[_-]+/g, " ")
          .trim();
        if (cleaned.length >= 3) setTitle(cleaned.slice(0, 120));
      }
      // Auto-detect exact duration from local video metadata
      const detected = await readVideoDuration(file);
      if (detected) setDurationSeconds(String(detected));
      videoUploader.start({ file });
    } else {
      if (localThumbPreview) URL.revokeObjectURL(localThumbPreview);
      setLocalThumbPreview(URL.createObjectURL(file));
      thumbUploader.start({ file });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFieldErrors({});

    if (!videoKey && !videoUrl.trim()) {
      setFieldErrors({
        videoUrl: ["Upload a video file or provide a valid video URL."],
      });
      toast.error("Please add a video file or URL before saving.");
      return;
    }

    setSubmitting(true);
    const payload = {
      ...(mode === "create" ? { id: videoIdRef.current } : {}),
      title: title.trim(),
      description: description.trim(),
      categoryId: categoryId ? Number(categoryId) : null,
      durationSeconds: Number(durationSeconds),
      status,
      isPublicGuest,
      videoKey,
      videoUrl: videoUrl.trim() || null,
      thumbnailKey,
      thumbnailUrl: thumbnailUrl.trim() || null,
    };

    try {
      const endpoint =
        mode === "create" ? "/api/videos" : `/api/videos/${initialVideo?.id}`;
      const res = await fetch(endpoint, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok) {
        if (data?.fieldErrors) setFieldErrors(data.fieldErrors);
        toast.error(data?.error || "Could not save video.");
        return;
      }

      toast.success(
        mode === "create"
          ? status === "published"
            ? "Video published live."
            : "Saved to drafts."
          : "Video updated."
      );
      router.push("/creator");
      router.refresh();
    } catch {
      toast.error("Network error while saving video.");
    } finally {
      setSubmitting(false);
    }
  }

  const previewImage =
    localThumbPreview || thumbnailUrl || initialVideo?.thumbnailUrl || null;
  const selectedCategoryName = categories.find(
    (c) => String(c.id) === categoryId
  )?.name;

  return (
    <form onSubmit={handleSubmit} className="grid gap-10 lg:grid-cols-12">
      {/* Left Main Form */}
      <div className="space-y-8 lg:col-span-8">
        {/* 1. Video Upload Dropzone */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Video File</h2>
            <span className="text-xs text-slate-500">
              MP4 or WebM · up to 25 MB
            </span>
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDraggingVideo(true);
            }}
            onDragLeave={() => setDraggingVideo(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDraggingVideo(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleSelectFile(file, "video");
            }}
            className={cn(
              "group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center transition-all",
              draggingVideo
                ? "border-blue-400 bg-blue-500/[0.08]"
                : videoKey
                ? "border-emerald-500/35 bg-emerald-500/[0.04] hover:border-emerald-400/50"
                : "border-white/[0.14] bg-[#14171C]/60 hover:border-white/30 hover:bg-[#14171C]"
            )}
          >
            <div
              className={cn(
                "mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border transition-colors",
                videoKey
                  ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                  : "border-white/[0.1] bg-white/[0.04] text-slate-300 group-hover:text-white"
              )}
            >
              {videoUploading ? (
                <Loader2 className="h-5 w-5 animate-spin text-blue-400" />
              ) : videoKey ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <UploadCloud className="h-5 w-5" />
              )}
            </div>

            {videoUpload?.pending ? (
              <>
                <p className="text-sm font-semibold text-white">
                  {videoUpload.status === "finishing"
                    ? "Finalizing upload..."
                    : `Uploading ${videoUpload.percent}%`}
                </p>
                {videoFileName && (
                  <p className="mt-1 max-w-xs truncate text-xs text-slate-400">
                    {videoFileName}
                  </p>
                )}
              </>
            ) : videoKey ? (
              <>
                <p className="text-sm font-semibold text-emerald-200">
                  Video ready
                </p>
                <p className="mt-1 max-w-sm truncate text-xs text-slate-400">
                  {videoFileName ?? "Uploaded file attached — click to replace"}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-white">
                  Drop your video here, or{" "}
                  <span className="text-blue-400 underline decoration-blue-400/40 underline-offset-4">
                    browse files
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Duration and draft title are detected automatically
                </p>
              </>
            )}

            <input
              type="file"
              accept={videoUploader.accept || "video/mp4,video/webm"}
              className="sr-only"
              disabled={videoUploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleSelectFile(file, "video");
                e.target.value = "";
              }}
            />
          </label>

          {videoUpload?.pending && (
            <div className="space-y-2 pt-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-blue-400 transition-all duration-200"
                  style={{ width: `${videoUpload.percent}%` }}
                />
              </div>
              {videoUpload.status !== "finishing" && (
                <button
                  type="button"
                  onClick={() => videoUpload.cancel()}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-red-300"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel upload
                </button>
              )}
            </div>
          )}

          {videoUpload?.status === "error" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {videoUpload.error.message}
              </span>
              <button
                type="button"
                onClick={() => videoUpload.retry()}
                className="inline-flex items-center gap-1 rounded-full border border-red-400/30 bg-red-500/20 px-3 py-1 font-medium text-red-100 hover:bg-red-500/30"
              >
                <RotateCcw className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}

          {/* Collapsible External MP4 URL fallback */}
          <div>
            <button
              type="button"
              onClick={() => setShowUrlFallback((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white"
            >
              <Link2 className="h-3.5 w-3.5" />
              Use an external MP4 URL instead
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  showUrlFallback && "rotate-180"
                )}
              />
            </button>

            {showUrlFallback && (
              <div className="mt-2.5">
                <input
                  id="video-url-fallback"
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://example.com/stream.mp4"
                  className="w-full rounded-xl border border-white/[0.1] bg-[#14171C] px-4 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition-colors focus:border-blue-400/50"
                />
              </div>
            )}

            {fieldErrors.videoUrl?.[0] && (
              <p className="mt-1.5 text-xs text-red-400">
                {fieldErrors.videoUrl[0]}
              </p>
            )}
          </div>
        </section>

        <div className="h-px bg-white/[0.06]" />

        {/* 2. Details */}
        <section className="space-y-5">
          <h2 className="text-sm font-semibold text-white">Details</h2>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="video-title"
                className="text-xs font-medium text-slate-300"
              >
                Title
              </label>
              <span className="text-[11px] tabular-nums text-slate-500">
                {title.length}/120
              </span>
            </div>
            <input
              id="video-title"
              type="text"
              required
              minLength={3}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Give your film a title"
              className="w-full rounded-xl border border-white/[0.1] bg-[#14171C] px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-blue-400/50"
            />
            {fieldErrors.title?.[0] && (
              <p className="text-xs text-red-400">{fieldErrors.title[0]}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="video-description"
                className="text-xs font-medium text-slate-300"
              >
                Synopsis
              </label>
              {description.length > 0 && (
                <span className="text-[11px] tabular-nums text-slate-500">
                  {description.length}/2000
                </span>
              )}
            </div>
            <textarea
              id="video-description"
              rows={4}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write a short synopsis for viewers..."
              className="w-full resize-none rounded-xl border border-white/[0.1] bg-[#14171C] px-4 py-3 text-sm leading-relaxed text-white placeholder:text-slate-500 outline-none transition-colors focus:border-blue-400/50"
            />
            {fieldErrors.description?.[0] && (
              <p className="text-xs text-red-400">
                {fieldErrors.description[0]}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="video-category"
                className="text-xs font-medium text-slate-300"
              >
                Genre
              </label>
              <select
                id="video-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#14171C] px-4 py-3 text-sm text-white outline-none transition-colors focus:border-blue-400/50"
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="video-duration"
                className="text-xs font-medium text-slate-300"
              >
                Duration (seconds)
              </label>
              <input
                id="video-duration"
                type="number"
                required
                min={1}
                max={86400}
                value={durationSeconds}
                onChange={(e) => setDurationSeconds(e.target.value)}
                className="w-full rounded-xl border border-white/[0.1] bg-[#14171C] px-4 py-3 text-sm tabular-nums text-white outline-none transition-colors focus:border-blue-400/50"
              />
              {fieldErrors.durationSeconds?.[0] && (
                <p className="text-xs text-red-400">
                  {fieldErrors.durationSeconds[0]}
                </p>
              )}
            </div>
          </div>
        </section>

        <div className="h-px bg-white/[0.06]" />

        {/* 3. Thumbnail Artwork */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Thumbnail</h2>
            <span className="text-xs text-slate-500">
              JPEG, PNG, or WebP · 16:9 recommended · max 5 MB
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.04] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/[0.08]">
              {thumbUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400" />
              ) : (
                <ImageIcon className="h-3.5 w-3.5" />
              )}
              {thumbUpload?.pending
                ? thumbUpload.status === "finishing"
                  ? "Finalizing..."
                  : `Uploading ${thumbUpload.percent}%`
                : thumbnailKey || localThumbPreview
                ? "Replace Artwork"
                : "Upload Artwork"}
              <input
                type="file"
                accept={
                  thumbUploader.accept || "image/jpeg,image/png,image/webp"
                }
                className="sr-only"
                disabled={thumbUploading}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleSelectFile(file, "thumbnail");
                  e.target.value = "";
                }}
              />
            </label>

            <button
              type="button"
              onClick={() => setShowThumbUrl((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition-colors hover:text-white"
            >
              <Link2 className="h-3.5 w-3.5" />
              Or paste image URL
            </button>

            {thumbnailKey && !thumbUploading && (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Artwork attached
              </span>
            )}
          </div>

          {showThumbUrl && (
            <input
              type="url"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              placeholder="https://images.unsplash.com/..."
              aria-label="Thumbnail URL"
              className="w-full rounded-xl border border-white/[0.1] bg-[#14171C] px-4 py-2.5 text-sm text-white placeholder:text-slate-600 outline-none transition-colors focus:border-blue-400/50"
            />
          )}

          {thumbUpload?.pending && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-blue-400 transition-all duration-200"
                style={{ width: `${thumbUpload.percent}%` }}
              />
            </div>
          )}

          {thumbUpload?.status === "error" && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
              <span className="inline-flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {thumbUpload.error.message}
              </span>
              <button
                type="button"
                onClick={() => thumbUpload.retry()}
                className="inline-flex items-center gap-1 rounded-full border border-red-400/30 bg-red-500/20 px-3 py-1 font-medium text-red-100 hover:bg-red-500/30"
              >
                <RotateCcw className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Right Sticky Publishing & Live Preview */}
      <aside className="lg:col-span-4">
        <div className="sticky top-24 space-y-6 rounded-3xl border border-white/[0.08] bg-[#14171C]/80 p-6 backdrop-blur-xl">
          {/* Live Card Preview */}
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-slate-400">Preview</p>
            <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B0D10]">
              <div className="relative aspect-video w-full bg-gradient-to-br from-slate-800/50 to-slate-950">
                {previewImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewImage}
                    alt="Card preview"
                    className="h-full w-full object-cover brightness-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-600">
                    <VideoIcon className="h-8 w-8" />
                  </div>
                )}
                {selectedCategoryName && (
                  <span className="absolute left-2.5 top-2.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-0.5 text-[10px] font-medium text-slate-100 backdrop-blur-md">
                    {selectedCategoryName}
                  </span>
                )}
                {!isPublicGuest && (
                  <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-black/60 px-2 py-0.5 text-[10px] font-medium text-amber-200 backdrop-blur-md">
                    <Lock className="h-2.5 w-2.5" />
                    Members
                  </span>
                )}
                <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                  {formatDuration(Number(durationSeconds) || 0)}
                </span>
              </div>
              <div className="space-y-1 p-3.5">
                <p className="truncate text-sm font-semibold text-white">
                  {title.trim() || "Untitled Release"}
                </p>
                <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
                  {description.trim() || "Your synopsis appears here."}
                </p>
              </div>
            </div>
          </div>

          <div className="h-px bg-white/[0.06]" />

          {/* Status Segmented Toggle */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-400">Visibility</p>
            <div className="grid grid-cols-2 rounded-full border border-white/[0.1] bg-[#0B0D10] p-1">
              <button
                type="button"
                onClick={() => setStatus("draft")}
                className={cn(
                  "rounded-full py-1.5 text-xs font-semibold transition-all",
                  status === "draft"
                    ? "bg-white/15 text-amber-200"
                    : "text-slate-400 hover:text-white"
                )}
              >
                Draft
              </button>
              <button
                type="button"
                onClick={() => setStatus("published")}
                className={cn(
                  "rounded-full py-1.5 text-xs font-semibold transition-all",
                  status === "published"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "text-slate-400 hover:text-white"
                )}
              >
                Published
              </button>
            </div>
          </div>

          {/* Guest Access Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={isPublicGuest}
            onClick={() => setIsPublicGuest((prev) => !prev)}
            className="flex w-full items-center justify-between gap-3 py-1 text-left"
          >
            <div className="flex items-center gap-2.5">
              {isPublicGuest ? (
                <Globe className="h-4 w-4 text-slate-300" />
              ) : (
                <Lock className="h-4 w-4 text-amber-300" />
              )}
              <div>
                <p className="text-xs font-medium text-white">
                  Public guest access
                </p>
                <p className="text-[11px] text-slate-500">
                  {isPublicGuest
                    ? "Anyone can watch"
                    : "Signed-in members only"}
                </p>
              </div>
            </div>

            <span
              className={cn(
                "relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors",
                isPublicGuest ? "bg-blue-500" : "bg-white/15"
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform",
                  isPublicGuest ? "translate-x-4" : "translate-x-0.5"
                )}
              />
            </span>
          </button>

          {/* Primary Submit CTA */}
          <button
            type="submit"
            disabled={submitting || videoUploading || thumbUploading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-[#0B0D10] transition-all hover:scale-[1.01] hover:bg-blue-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "edit"
              ? "Save Changes"
              : status === "published"
              ? "Publish Video"
              : "Save Draft"}
          </button>
        </div>
      </aside>
    </form>
  );
}
