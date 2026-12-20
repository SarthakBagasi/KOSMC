import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockSignedReadUrl = vi.fn();
const mockDel = vi.fn();
const mockAuth = vi.fn();
const mockGetCurrentDbUser = vi.fn();

vi.mock("@upstash/blob", async () => {
  const actual = await vi.importActual<typeof import("@upstash/blob")>(
    "@upstash/blob"
  );
  return {
    ...actual,
    Bucket: {
      fromEnv: vi.fn(() => ({
        signedReadUrl: mockSignedReadUrl,
        del: mockDel,
      })),
    },
  };
});

vi.mock("@clerk/nextjs/server", () => ({
  auth: (...args: unknown[]) => mockAuth(...args),
}));

vi.mock("@/lib/auth", () => ({
  isClerkConfigured: () => true,
  getCurrentDbUser: () => mockGetCurrentDbUser(),
}));

import {
  buildSafeBlobPath,
  createSignedReadUrl,
  deleteStoredObject,
  isKeyOwnedByUser,
  resolveThumbnailUrl,
  validateUploadConstraints,
} from "@/lib/storage";
import {
  getPublicRouteConstraints,
  handleUploadPost,
} from "@/lib/uploads";
import {
  MAX_THUMBNAIL_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
} from "@/lib/validation";

describe("Upstash Blob Storage Helpers", () => {
  beforeEach(() => {
    process.env.UPSTASH_BLOB_TOKEN = "upstash_test_token_12345";
    mockSignedReadUrl.mockReset();
    mockDel.mockReset();
    mockAuth.mockReset();
    mockGetCurrentDbUser.mockReset();
  });

  afterEach(() => {
    delete process.env.UPSTASH_BLOB_TOKEN;
  });

  it("accepts valid video MIME types within 25 MB", () => {
    expect(
      validateUploadConstraints({
        purpose: "video",
        contentType: "video/mp4",
        fileSize: 10_000_000,
      })
    ).toEqual({ ok: true, extension: "mp4" });

    expect(
      validateUploadConstraints({
        purpose: "video",
        contentType: "video/webm",
        fileSize: MAX_VIDEO_SIZE_BYTES,
      })
    ).toEqual({ ok: true, extension: "webm" });
  });

  it("rejects oversized or invalid video uploads", () => {
    expect(
      validateUploadConstraints({
        purpose: "video",
        contentType: "video/mp4",
        fileSize: MAX_VIDEO_SIZE_BYTES + 1,
      }).ok
    ).toBe(false);

    expect(
      validateUploadConstraints({
        purpose: "video",
        contentType: "video/x-msvideo",
        fileSize: 1024,
      }).ok
    ).toBe(false);

    expect(
      validateUploadConstraints({
        purpose: "video",
        contentType: "video/mp4",
        fileSize: 0,
      }).ok
    ).toBe(false);
  });

  it("validates thumbnail MIME types and 5 MB limit", () => {
    expect(
      validateUploadConstraints({
        purpose: "thumbnail",
        contentType: "image/jpeg",
        fileSize: 512_000,
      })
    ).toEqual({ ok: true, extension: "jpg" });

    expect(
      validateUploadConstraints({
        purpose: "thumbnail",
        contentType: "image/png",
        fileSize: MAX_THUMBNAIL_SIZE_BYTES,
      })
    ).toEqual({ ok: true, extension: "png" });

    expect(
      validateUploadConstraints({
        purpose: "thumbnail",
        contentType: "image/webp",
        fileSize: MAX_THUMBNAIL_SIZE_BYTES + 1,
      }).ok
    ).toBe(false);

    expect(
      validateUploadConstraints({
        purpose: "thumbnail",
        contentType: "image/svg+xml",
        fileSize: 512,
      }).ok
    ).toBe(false);
  });

  it("builds safe server-side paths without trusting client filenames", () => {
    const key = buildSafeBlobPath({
      userId: "user-123",
      extension: "mp4",
      fileId: "fixed-uuid",
    });
    expect(key).toBe("user-123/fixed-uuid.mp4");
  });

  it("enforces per-user key prefix ownership and blocks traversal", () => {
    expect(isKeyOwnedByUser("user-123/abc.mp4", "user-123")).toBe(true);
    expect(isKeyOwnedByUser("user-999/abc.mp4", "user-123")).toBe(false);
    expect(isKeyOwnedByUser("user-123/../user-999/abc.mp4", "user-123")).toBe(
      false
    );
    expect(isKeyOwnedByUser("/user-123/abc.mp4", "user-123")).toBe(false);
    expect(isKeyOwnedByUser(null, "user-123")).toBe(true);
  });

  it("creates short-lived signed read URLs for private objects", async () => {
    const expiresAt = new Date(Date.now() + 600_000);
    mockSignedReadUrl.mockResolvedValueOnce({
      url: "https://blob.upstash.example/signed?token=abc",
      expiresAt,
    });

    const result = await createSignedReadUrl("user-123/video.mp4");
    expect(mockSignedReadUrl).toHaveBeenCalledWith("user-123/video.mp4", {
      expiresIn: "10m",
    });
    expect(result.url).toBe("https://blob.upstash.example/signed?token=abc");
    expect(result.expiresAt).toBe(expiresAt.toISOString());
    expect(result.expiresIn).toBeGreaterThan(0);
  });

  it("deletes stored objects safely via Bucket.del", async () => {
    mockDel.mockResolvedValueOnce(undefined);
    await deleteStoredObject("user-123/video.mp4");
    expect(mockDel).toHaveBeenCalledWith("user-123/video.mp4");
  });

  it("always signs private thumbnail keys first and ignores stale R2 URLs", async () => {
    const expiresAt = new Date(Date.now() + 600_000);
    mockSignedReadUrl.mockResolvedValueOnce({
      url: "https://blob.upstash.example/thumb-signed",
      expiresAt,
    });
    const signed = await resolveThumbnailUrl(
      "user-123/thumb.png",
      "https://acct.r2.cloudflarestorage.com/bucket/stale.png?X-Amz-Expires=600"
    );
    expect(signed).toBe("https://blob.upstash.example/thumb-signed");
    expect(mockSignedReadUrl).toHaveBeenCalledWith("user-123/thumb.png", {
      expiresIn: "10m",
    });

    const external = await resolveThumbnailUrl(
      null,
      "https://images.unsplash.com/photo-123"
    );
    expect(external).toBe("https://images.unsplash.com/photo-123");

    const staleOnly = await resolveThumbnailUrl(
      null,
      "https://acct.r2.cloudflarestorage.com/bucket/stale.png"
    );
    expect(staleOnly).toBeNull();
  });
});

describe("Upstash Blob uploadHandler RBAC & Constraints", () => {
  beforeEach(() => {
    process.env.UPSTASH_BLOB_TOKEN = "upstash_test_token_12345";
    mockAuth.mockReset();
    mockGetCurrentDbUser.mockReset();
  });

  afterEach(() => {
    delete process.env.UPSTASH_BLOB_TOKEN;
  });

  it("serves public route constraints for video and thumbnail routes", () => {
    const videoConstraints = getPublicRouteConstraints("video");
    expect(videoConstraints.contentTypes).toEqual(["video/mp4", "video/webm"]);
    expect(videoConstraints.maxSize).toBe(25_000_000);

    const thumbConstraints = getPublicRouteConstraints("thumbnail");
    expect(thumbConstraints.contentTypes).toEqual([
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    expect(thumbConstraints.maxSize).toBe(5_000_000);
  });

  it("rejects unauthenticated Guests with 401 on POST /api/uploads", async () => {
    mockAuth.mockResolvedValueOnce({ userId: null });
    const res = await handleUploadPost(
      new Request("http://localhost:3000/api/uploads?route=video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phase: "begin",
          file: { name: "evil.mp4", type: "video/mp4", size: 1024 },
        }),
      })
    );
    expect(res.status).toBe(401);
  });

  it("rejects authenticated Audience members with 403 on POST /api/uploads", async () => {
    mockAuth.mockResolvedValueOnce({ userId: "clerk_audience_1" });
    mockGetCurrentDbUser.mockResolvedValueOnce({
      id: "audience-db-id",
      role: "audience",
    });

    const res = await handleUploadPost(
      new Request("http://localhost:3000/api/uploads?route=video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phase: "begin",
          file: { name: "clip.mp4", type: "video/mp4", size: 1024 },
        }),
      })
    );
    expect(res.status).toBe(403);
  });
});
