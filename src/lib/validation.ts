import { z } from "zod";

export const USER_ROLES = ["creator", "audience"] as const;
export const VIDEO_STATUSES = ["draft", "published"] as const;

export const ALLOWED_VIDEO_MIME_TYPES = ["video/mp4", "video/webm"] as const;
export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_VIDEO_SIZE_BYTES = 25_000_000; // 25 MB (Upstash Blob decimal '25mb')
export const MAX_THUMBNAIL_SIZE_BYTES = 5_000_000; // 5 MB (Upstash Blob decimal '5mb')

export const roleSchema = z.enum(USER_ROLES);
export const videoStatusSchema = z.enum(VIDEO_STATUSES);

const optionalHttpUrl = z
  .string()
  .trim()
  .max(2048, "URL is too long")
  .refine(
    (val) => {
      if (val === "") return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Must be a valid http(s) URL" }
  )
  .nullable()
  .optional()
  .transform((val) =>
    val === undefined ? undefined : val === "" ? null : val
  );

const optionalObjectKey = z
  .string()
  .trim()
  .max(512, "Object key is too long")
  .refine(
    (val) => {
      if (val === "") return true;
      // Reject path traversal or leading slashes
      return (
        !val.includes("..") &&
        !val.startsWith("/") &&
        /^[a-zA-Z0-9\-_/.]+$/.test(val)
      );
    },
    { message: "Invalid storage key format" }
  )
  .nullable()
  .optional()
  .transform((val) =>
    val === undefined ? undefined : val === "" ? null : val
  );

export const uuidParamSchema = z.string().uuid("Invalid identifier format");

export const onboardingSchema = z.object({
  role: roleSchema,
  fullName: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be under 80 characters")
    .optional(),
});

export const profileUpdateSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(80, "Full name must be at most 80 characters"),
    bio: z
      .string()
      .trim()
      .max(500, "Bio must be at most 500 characters")
      .default(""),
  })
  .strict(); // Strictly rejects unexpected fields like `role`

export const createVideoSchema = z
  .object({
    id: z.string().uuid().optional(),
    title: z
      .string()
      .trim()
      .min(3, "Title must be at least 3 characters")
      .max(120, "Title must be at most 120 characters"),
    description: z
      .string()
      .trim()
      .max(2000, "Description must be at most 2000 characters")
      .default(""),
    categoryId: z.coerce
      .number()
      .int("Category must be an integer")
      .positive("Select a valid category")
      .nullable()
      .optional()
      .default(null),
    durationSeconds: z.coerce
      .number()
      .int("Duration must be a whole number of seconds")
      .min(1, "Duration must be at least 1 second")
      .max(86400, "Duration cannot exceed 24 hours"),
    status: videoStatusSchema.default("draft"),
    isPublicGuest: z.boolean().default(true),
    thumbnailKey: optionalObjectKey,
    thumbnailUrl: optionalHttpUrl,
    videoKey: optionalObjectKey,
    videoUrl: optionalHttpUrl,
  })
  .refine((data) => Boolean(data.videoKey || data.videoUrl), {
    message: "Provide either an uploaded video file or a valid video URL.",
    path: ["videoUrl"],
  });

export const updateVideoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(120, "Title must be at most 120 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be at most 2000 characters")
    .optional(),
  categoryId: z.coerce
    .number()
    .int("Category must be an integer")
    .positive("Select a valid category")
    .nullable()
    .optional(),
  durationSeconds: z.coerce
    .number()
    .int("Duration must be a whole number of seconds")
    .min(1, "Duration must be at least 1 second")
    .max(86400, "Duration cannot exceed 24 hours")
    .optional(),
  status: videoStatusSchema.optional(),
  isPublicGuest: z.boolean().optional(),
  thumbnailKey: optionalObjectKey,
  thumbnailUrl: optionalHttpUrl,
  videoKey: optionalObjectKey,
  videoUrl: optionalHttpUrl,
});

export const uploadUrlRequestSchema = z
  .object({
    videoId: z.string().uuid("videoId must be a valid UUID"),
    purpose: z.enum(["video", "thumbnail"]),
    contentType: z.string().trim().toLowerCase(),
    fileSize: z.coerce
      .number()
      .int("File size must be an integer")
      .positive("File size must be greater than zero"),
  })
  .superRefine((data, ctx) => {
    if (data.purpose === "video") {
      if (
        !(ALLOWED_VIDEO_MIME_TYPES as readonly string[]).includes(
          data.contentType
        )
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["contentType"],
          message: "Video must be video/mp4 or video/webm.",
        });
      }
      if (data.fileSize > MAX_VIDEO_SIZE_BYTES) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fileSize"],
          message: "Video exceeds the maximum allowed size of 25 MB.",
        });
      }
    } else {
      if (
        !(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(
          data.contentType
        )
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["contentType"],
          message: "Thumbnail must be image/jpeg, image/png, or image/webp.",
        });
      }
      if (data.fileSize > MAX_THUMBNAIL_SIZE_BYTES) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["fileSize"],
          message: "Thumbnail exceeds the maximum allowed size of 5 MB.",
        });
      }
    }
  });

export const watchlistToggleSchema = z.object({
  videoId: z.string().uuid("videoId must be a valid UUID"),
});

export const createCommentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty")
    .max(1000, "Comment must be under 1000 characters"),
});

export const browseQuerySchema = z.object({
  q: z.string().trim().max(100).optional().default(""),
  category: z.string().trim().max(60).optional().default(""),
  limit: z.coerce.number().int().min(1).max(60).optional().default(24),
  offset: z.coerce.number().int().min(0).max(1000).optional().default(0),
});

export function formatZodError(error: z.ZodError): {
  error: string;
  fieldErrors: Record<string, string[] | undefined>;
} {
  const flattened = error.flatten();
  const firstFieldError = Object.values(flattened.fieldErrors)
    .flat()
    .find(Boolean);
  return {
    error: firstFieldError || flattened.formErrors[0] || "Invalid request data",
    fieldErrors: flattened.fieldErrors,
  };
}
