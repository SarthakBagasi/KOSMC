import "server-only";
import { auth } from "@clerk/nextjs/server";
import { BlobError, uploadHandler } from "@upstash/blob";
import { canCreateVideo } from "./access";
import { getCurrentDbUser, isClerkConfigured } from "./auth";
import { checkRateLimit, getClientIdentifier } from "./rate-limit";
import {
  buildSafeBlobPath,
  getBucket,
  isBlobConfigured,
  validateUploadConstraints,
} from "./storage";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  MAX_THUMBNAIL_SIZE_BYTES,
  MAX_VIDEO_SIZE_BYTES,
} from "./validation";

export function createUploadsHandler() {
  return uploadHandler({
    bucket: getBucket(),
    endpoint: "/api/uploads",
    context: async (request) => {
      if (!isClerkConfigured()) {
        throw new BlobError("unauthorized", {
          status: 503,
          message: "Authentication service is not configured.",
        });
      }

      const { userId } = await auth();
      if (!userId) {
        throw new BlobError("unauthorized", {
          status: 401,
          message: "Authentication required.",
        });
      }

      const limit = checkRateLimit(
        `uploads:${getClientIdentifier(request, userId)}`,
        { limit: 30, windowMs: 60_000 }
      );
      if (!limit.allowed) {
        throw new BlobError("rate_limited", {
          status: 429,
          retryAfter: limit.retryAfterSeconds,
          message: "Too many upload requests. Please try again shortly.",
        });
      }

      const dbUser = await getCurrentDbUser();
      if (!dbUser) {
        throw new BlobError("forbidden", {
          status: 403,
          message: "Complete onboarding to select your account role.",
        });
      }

      const access = canCreateVideo({ id: dbUser.id, role: dbUser.role });
      if (!access.allowed) {
        throw new BlobError(
          access.status === 401 ? "unauthorized" : "forbidden",
          {
            status: access.status,
            message: access.reason,
          }
        );
      }

      return { user: dbUser };
    },
    routes: {
      video: {
        constraints: {
          contentTypes: [...ALLOWED_VIDEO_MIME_TYPES],
          maxSize: "25mb",
        },
        onBeforeUpload: async ({ ctx, file }) => {
          const validation = validateUploadConstraints({
            purpose: "video",
            contentType: file.type,
            fileSize: file.size,
          });
          if (!validation.ok) {
            throw new BlobError("invalid_input", {
              status: 400,
              message: validation.reason,
            });
          }

          // Server-generated safe path — never trusts client filename
          const path = buildSafeBlobPath({
            userId: ctx.user.id,
            extension: validation.extension,
          });

          return {
            path,
            metadata: {
              ownerid: ctx.user.id,
              purpose: "video",
            },
          };
        },
        onUploadComplete: async ({ path, size, contentType, metadata }) => {
          return {
            path,
            size,
            contentType,
            ownerId: metadata.ownerid,
            purpose: "video" as const,
          };
        },
      },
      thumbnail: {
        constraints: {
          contentTypes: [...ALLOWED_IMAGE_MIME_TYPES],
          maxSize: "5mb",
        },
        onBeforeUpload: async ({ ctx, file }) => {
          const validation = validateUploadConstraints({
            purpose: "thumbnail",
            contentType: file.type,
            fileSize: file.size,
          });
          if (!validation.ok) {
            throw new BlobError("invalid_input", {
              status: 400,
              message: validation.reason,
            });
          }

          // Server-generated safe path — never trusts client filename
          const path = buildSafeBlobPath({
            userId: ctx.user.id,
            extension: validation.extension,
          });

          return {
            path,
            metadata: {
              ownerid: ctx.user.id,
              purpose: "thumbnail",
            },
          };
        },
        onUploadComplete: async ({ path, size, contentType, metadata }) => {
          return {
            path,
            size,
            contentType,
            ownerId: metadata.ownerid,
            purpose: "thumbnail" as const,
          };
        },
      },
    },
  });
}

export type UploadsHandler = ReturnType<typeof createUploadsHandler>;

let cachedHandler: UploadsHandler | null = null;

export function getUploadsHandler(): UploadsHandler {
  if (cachedHandler) return cachedHandler;
  cachedHandler = createUploadsHandler();
  return cachedHandler;
}

/**
 * Serves public route constraints on GET even before UPSTASH_BLOB_TOKEN is configured.
 */
export function getPublicRouteConstraints(routeName: string | null) {
  if (routeName === "thumbnail") {
    return {
      contentTypes: [...ALLOWED_IMAGE_MIME_TYPES],
      maxSize: MAX_THUMBNAIL_SIZE_BYTES,
    };
  }
  return {
    contentTypes: [...ALLOWED_VIDEO_MIME_TYPES],
    maxSize: MAX_VIDEO_SIZE_BYTES,
  };
}

export async function handleUploadGet(request: Request): Promise<Response> {
  if (isBlobConfigured()) {
    return getUploadsHandler().GET(request);
  }
  const routeName = new URL(request.url).searchParams.get("route");
  return Response.json(getPublicRouteConstraints(routeName));
}

export async function handleUploadPost(request: Request): Promise<Response> {
  if (!isClerkConfigured()) {
    return Response.json(
      { error: "Authentication service is not configured." },
      { status: 503 }
    );
  }

  // Enforce auth & creator RBAC before touching Upstash Blob
  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }

  const dbUser = await getCurrentDbUser();
  if (!dbUser) {
    return Response.json(
      { error: "Complete onboarding to select your account role." },
      { status: 403 }
    );
  }

  const access = canCreateVideo({ id: dbUser.id, role: dbUser.role });
  if (!access.allowed) {
    return Response.json({ error: access.reason }, { status: access.status });
  }

  if (!isBlobConfigured()) {
    return Response.json(
      {
        error:
          "Upstash Blob storage is not configured. Add UPSTASH_BLOB_TOKEN to .env.local or use a public MP4 URL fallback.",
      },
      { status: 503 }
    );
  }

  return getUploadsHandler().POST(request);
}
