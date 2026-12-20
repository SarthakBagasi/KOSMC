import "server-only";
import { Bucket } from "@upstash/blob";
import crypto from "crypto";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  MAX_THUMBNAIL_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
} from "./validation";

const MIME_TO_EXT: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/**
 * Upstash Blob signed read URLs allow up to 10 minutes maximum lifetime.
 */
export const SIGNED_PLAYBACK_TTL = "10m" as const;
export const SIGNED_PLAYBACK_TTL_SECONDS = 600;
export const SIGNED_THUMBNAIL_TTL = "10m" as const;

export function isBlobConfigured(): boolean {
  const token = process.env.UPSTASH_BLOB_TOKEN?.trim();
  return Boolean(token && !token.includes("replace_me"));
}

let cachedBucket: Bucket | null = null;

/**
 * Returns the singleton Upstash Blob bucket initialized via `Bucket.fromEnv()`.
 * Lazily constructed so importing this module during `next build` without
 * UPSTASH_BLOB_TOKEN set does not crash static compilation.
 */
export function getBucket(): Bucket {
  if (cachedBucket) return cachedBucket;
  cachedBucket = Bucket.fromEnv();
  return cachedBucket;
}

export function validateUploadConstraints(params: {
  purpose: "video" | "thumbnail";
  contentType: string;
  fileSize: number;
}): { ok: true; extension: string } | { ok: false; reason: string } {
  const normalizedType = params.contentType.trim().toLowerCase();

  if (params.fileSize <= 0) {
    return { ok: false, reason: "File size must be greater than zero." };
  }

  if (params.purpose === "video") {
    if (!(ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(normalizedType)) {
      return { ok: false, reason: "Unsupported video format. Use MP4 or WebM." };
    }
    if (params.fileSize > MAX_VIDEO_SIZE_BYTES) {
      return { ok: false, reason: "Video exceeds the 25 MB limit." };
    }
  } else {
    if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(normalizedType)) {
      return {
        ok: false,
        reason: "Unsupported image format. Use JPEG, PNG, or WebP.",
      };
    }
    if (params.fileSize > MAX_THUMBNAIL_SIZE_BYTES) {
      return { ok: false, reason: "Thumbnail exceeds the 5 MB limit." };
    }
  }

  const extension = MIME_TO_EXT[normalizedType];
  if (!extension) {
    return { ok: false, reason: "Unsupported file extension." };
  }

  return { ok: true, extension };
}

/**
 * Generates a safe, non-guessable server-side Upstash Blob path.
 * Format: `${userId}/${uuid}.${ext}` (never trusts client filenames).
 */
export function buildSafeBlobPath(params: {
  userId: string;
  extension: string;
  fileId?: string;
}): string {
  const safeUser = params.userId.replace(/[^a-zA-Z0-9\-_]/g, "");
  const safeExt = params.extension.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  const id = params.fileId ?? crypto.randomUUID();
  return `${safeUser}/${id}.${safeExt}`;
}

/**
 * Verifies that a supplied object key belongs strictly to the given user prefix.
 */
export function isKeyOwnedByUser(
  key: string | null | undefined,
  userId: string
): boolean {
  if (!key) return true;
  if (key.includes("..") || key.startsWith("/")) return false;
  return key.startsWith(`${userId}/`);
}

/**
 * Generates a short-lived signed read URL for a private Upstash Blob object.
 * Caller MUST verify visibility/ownership before calling this helper.
 */
export async function createSignedReadUrl(
  path: string,
  options?: { expiresIn?: string | number; downloadAs?: string }
): Promise<{ url: string; expiresIn: number; expiresAt: string }> {
  const bucket = getBucket();
  const signed = await bucket.signedReadUrl(path, {
    expiresIn: options?.expiresIn ?? SIGNED_PLAYBACK_TTL,
    ...(options?.downloadAs ? { downloadAs: options.downloadAs } : {}),
  });
  const expiresIn = Math.max(
    1,
    Math.floor((signed.expiresAt.getTime() - Date.now()) / 1000)
  );
  return {
    url: signed.url,
    expiresIn,
    expiresAt: signed.expiresAt.toISOString(),
  };
}

/**
 * Deletes an object from Upstash Blob when a creator deletes or replaces a video.
 * Swallows errors safely so DB mutations do not fail on missing/orphan keys.
 */
export async function deleteStoredObject(
  path: string | null | undefined
): Promise<void> {
  if (!path || !isBlobConfigured()) return;
  try {
    const bucket = getBucket();
    await bucket.del(path);
  } catch (err) {
    console.error("[Blob] Failed to delete object:", path, err);
  }
}

/**
 * Resolves a thumbnail URL for a video.
 * - ALWAYS prefers signing `thumbnailKey` fresh so private Upstash Blob
 *   thumbnails never serve a stale/expired URL accidentally saved in `fallbackUrl`.
 * - Falls back to external `fallbackUrl` (e.g. seeded demo artwork) when no key exists.
 */
export async function resolveThumbnailUrl(
  thumbnailKey: string | null | undefined,
  fallbackUrl: string | null | undefined
): Promise<string | null> {
  if (thumbnailKey && isBlobConfigured()) {
    try {
      const signed = await createSignedReadUrl(thumbnailKey, {
        expiresIn: SIGNED_THUMBNAIL_TTL,
      });
      return signed.url;
    } catch (err) {
      console.error("[Blob] Failed to sign thumbnail URL:", thumbnailKey, err);
    }
  }
  if (fallbackUrl && !fallbackUrl.includes(".r2.cloudflarestorage.com/")) {
    return fallbackUrl;
  }
  return null;
}
