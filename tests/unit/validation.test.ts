import { describe, expect, it } from "vitest";
import {
  browseQuerySchema,
  createCommentSchema,
  createVideoSchema,
  MAX_THUMBNAIL_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
  onboardingSchema,
  profileUpdateSchema,
  updateVideoSchema,
  uploadUrlRequestSchema,
  uuidParamSchema,
} from "@/lib/validation";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

describe("Zod Validation Schemas", () => {
  it("accepts valid creator and audience onboarding roles", () => {
    expect(onboardingSchema.safeParse({ role: "creator" }).success).toBe(true);
    expect(
      onboardingSchema.safeParse({ role: "audience", fullName: "Jane Doe" })
        .success
    ).toBe(true);
  });

  it("rejects invalid or privileged onboarding roles", () => {
    expect(onboardingSchema.safeParse({ role: "admin" }).success).toBe(false);
    expect(onboardingSchema.safeParse({ role: "superadmin" }).success).toBe(
      false
    );
  });

  it("strictly rejects role escalation fields in profileUpdateSchema", () => {
    const valid = profileUpdateSchema.safeParse({
      fullName: "Aria Vance",
      bio: "Sci-fi director.",
    });
    expect(valid.success).toBe(true);

    const tampered = profileUpdateSchema.safeParse({
      fullName: "Aria Vance",
      bio: "Attempted escalation",
      role: "creator",
    });
    expect(tampered.success).toBe(false);
  });

  it("requires either videoKey or videoUrl when creating a video", () => {
    const missingMedia = createVideoSchema.safeParse({
      title: "Midnight Orbit",
      description: "Test film",
      durationSeconds: 180,
      status: "draft",
      isPublicGuest: true,
    });
    expect(missingMedia.success).toBe(false);

    const withUrl = createVideoSchema.safeParse({
      title: "Midnight Orbit",
      description: "Test film",
      durationSeconds: 180,
      status: "published",
      isPublicGuest: true,
      videoUrl: "https://example.com/sample.mp4",
    });
    expect(withUrl.success).toBe(true);

    const withKey = createVideoSchema.safeParse({
      title: "Midnight Orbit",
      description: "Test film",
      durationSeconds: 180,
      status: "draft",
      isPublicGuest: false,
      videoKey: `${VALID_UUID}/${VALID_UUID}/file.mp4`,
    });
    expect(withKey.success).toBe(true);
  });

  it("rejects path traversal in object keys", () => {
    const traversal = createVideoSchema.safeParse({
      title: "Bad Key Film",
      durationSeconds: 90,
      videoKey: "../../etc/passwd",
    });
    expect(traversal.success).toBe(false);
  });

  it("rejects non-http(s) URLs such as javascript: payloads", () => {
    const xssUrl = createVideoSchema.safeParse({
      title: "XSS Attempt",
      durationSeconds: 60,
      videoUrl: "javascript:alert(1)",
    });
    expect(xssUrl.success).toBe(false);
  });

  it("validates upload URL requests for video and thumbnail constraints", () => {
    expect(
      uploadUrlRequestSchema.safeParse({
        videoId: VALID_UUID,
        purpose: "video",
        contentType: "video/mp4",
        fileSize: MAX_VIDEO_SIZE_BYTES,
      }).success
    ).toBe(true);

    expect(
      uploadUrlRequestSchema.safeParse({
        videoId: VALID_UUID,
        purpose: "video",
        contentType: "video/mp4",
        fileSize: MAX_VIDEO_SIZE_BYTES + 1,
      }).success
    ).toBe(false);

    expect(
      uploadUrlRequestSchema.safeParse({
        videoId: VALID_UUID,
        purpose: "video",
        contentType: "application/x-msdownload",
        fileSize: 1024,
      }).success
    ).toBe(false);

    expect(
      uploadUrlRequestSchema.safeParse({
        videoId: VALID_UUID,
        purpose: "thumbnail",
        contentType: "image/webp",
        fileSize: MAX_THUMBNAIL_SIZE_BYTES,
      }).success
    ).toBe(true);

    expect(
      uploadUrlRequestSchema.safeParse({
        videoId: VALID_UUID,
        purpose: "thumbnail",
        contentType: "image/svg+xml",
        fileSize: 1024,
      }).success
    ).toBe(false);
  });

  it("preserves omitted media fields as undefined in updateVideoSchema (PATCH safety)", () => {
    const patch = updateVideoSchema.parse({ status: "published" });
    expect(patch.status).toBe("published");
    expect(patch.videoKey).toBeUndefined();
    expect(patch.videoUrl).toBeUndefined();
    expect(patch.thumbnailKey).toBeUndefined();
    expect(patch.thumbnailUrl).toBeUndefined();

    // Explicit empty string or null still clears the field intentionally
    const cleared = updateVideoSchema.parse({ videoUrl: "", thumbnailUrl: null });
    expect(cleared.videoUrl).toBeNull();
    expect(cleared.thumbnailUrl).toBeNull();
  });

  it("validates UUID params and browse query defaults", () => {
    expect(uuidParamSchema.safeParse(VALID_UUID).success).toBe(true);
    expect(uuidParamSchema.safeParse("not-a-uuid").success).toBe(false);

    const parsed = browseQuerySchema.parse({});
    expect(parsed.limit).toBe(24);
    expect(parsed.offset).toBe(0);
  });

  it("validates comment body trimming and length limits", () => {
    const valid = createCommentSchema.safeParse({
      body: "  Incredible cinematography!  ",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.body).toBe("Incredible cinematography!");
    }

    expect(createCommentSchema.safeParse({ body: "   " }).success).toBe(false);
    expect(
      createCommentSchema.safeParse({ body: "a".repeat(1001) }).success
    ).toBe(false);
  });
});
