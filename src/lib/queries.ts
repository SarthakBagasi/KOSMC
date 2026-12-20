import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, users, videos, watchlist } from "@/db/schema";
import type {
  CategoryDTO,
  CreatorMetrics,
  CreatorVideoDTO,
  PublicUser,
  VideoCardDTO,
} from "@/types";
import { resolveThumbnailUrl } from "./storage";

export async function listCategories(): Promise<CategoryDTO[]> {
  try {
    return await db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
      })
      .from(categories)
      .orderBy(categories.name);
  } catch (err) {
    console.error("[db] listCategories failed:", err);
    return [];
  }
}

export async function listBrowseVideos(params: {
  isAuthenticated: boolean;
  q?: string;
  categorySlug?: string;
  limit?: number;
  offset?: number;
}): Promise<VideoCardDTO[]> {
  const conditions = [eq(videos.status, "published")];

  if (!params.isAuthenticated) {
    conditions.push(eq(videos.isPublicGuest, true));
  }

  if (params.categorySlug && params.categorySlug !== "all") {
    conditions.push(eq(categories.slug, params.categorySlug));
  }

  const query = params.q?.trim();
  if (query) {
    const pattern = `%${query}%`;
    const searchClause = or(
      ilike(videos.title, pattern),
      ilike(videos.description, pattern),
      ilike(users.fullName, pattern)
    );
    if (searchClause) conditions.push(searchClause);
  }

  try {
    const rows = await db
      .select({
        id: videos.id,
        creatorId: videos.creatorId,
        creatorName: users.fullName,
        creatorAvatarUrl: users.avatarUrl,
        categoryId: videos.categoryId,
        categoryName: categories.name,
        categorySlug: categories.slug,
        title: videos.title,
        description: videos.description,
        thumbnailKey: videos.thumbnailKey,
        thumbnailUrl: videos.thumbnailUrl,
        durationSeconds: videos.durationSeconds,
        status: videos.status,
        isPublicGuest: videos.isPublicGuest,
        viewsCount: videos.viewsCount,
        createdAt: videos.createdAt,
        updatedAt: videos.updatedAt,
      })
      .from(videos)
      .innerJoin(users, eq(videos.creatorId, users.id))
      .leftJoin(categories, eq(videos.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(desc(videos.viewsCount), desc(videos.createdAt))
      .limit(params.limit ?? 24)
      .offset(params.offset ?? 0);

    return await Promise.all(
      rows.map(async (row) => ({
        id: row.id,
        creatorId: row.creatorId,
        creatorName: row.creatorName,
        creatorAvatarUrl: row.creatorAvatarUrl,
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        categorySlug: row.categorySlug,
        title: row.title,
        description: row.description,
        thumbnailUrl: await resolveThumbnailUrl(
          row.thumbnailKey,
          row.thumbnailUrl
        ),
        durationSeconds: row.durationSeconds,
        status: row.status,
        isPublicGuest: row.isPublicGuest,
        viewsCount: row.viewsCount,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }))
    );
  } catch (err) {
    console.error("[db] listBrowseVideos failed:", err);
    return [];
  }
}

export async function getVideoWithDetails(videoId: string): Promise<
  (CreatorVideoDTO & { creatorBio: string }) | null
> {
  try {
    const [row] = await db
      .select({
        id: videos.id,
        creatorId: videos.creatorId,
        creatorName: users.fullName,
        creatorAvatarUrl: users.avatarUrl,
        creatorBio: users.bio,
        categoryId: videos.categoryId,
        categoryName: categories.name,
        categorySlug: categories.slug,
        title: videos.title,
        description: videos.description,
        thumbnailKey: videos.thumbnailKey,
        thumbnailUrl: videos.thumbnailUrl,
        videoKey: videos.videoKey,
        videoUrl: videos.videoUrl,
        durationSeconds: videos.durationSeconds,
        status: videos.status,
        isPublicGuest: videos.isPublicGuest,
        viewsCount: videos.viewsCount,
        createdAt: videos.createdAt,
        updatedAt: videos.updatedAt,
      })
      .from(videos)
      .innerJoin(users, eq(videos.creatorId, users.id))
      .leftJoin(categories, eq(videos.categoryId, categories.id))
      .where(eq(videos.id, videoId))
      .limit(1);

    if (!row) return null;

    return {
      id: row.id,
      creatorId: row.creatorId,
      creatorName: row.creatorName,
      creatorAvatarUrl: row.creatorAvatarUrl,
      creatorBio: row.creatorBio,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      categorySlug: row.categorySlug,
      title: row.title,
      description: row.description,
      thumbnailKey: row.thumbnailKey,
      thumbnailUrl: await resolveThumbnailUrl(row.thumbnailKey, row.thumbnailUrl),
      videoKey: row.videoKey,
      videoUrl: row.videoUrl,
      durationSeconds: row.durationSeconds,
      status: row.status,
      isPublicGuest: row.isPublicGuest,
      viewsCount: row.viewsCount,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (err) {
    console.error("[db] getVideoWithDetails failed:", err);
    return null;
  }
}

export async function listCreatorVideos(
  creatorId: string
): Promise<{ videos: CreatorVideoDTO[]; metrics: CreatorMetrics }> {
  const rows = await db
    .select({
      id: videos.id,
      creatorId: videos.creatorId,
      creatorName: users.fullName,
      creatorAvatarUrl: users.avatarUrl,
      categoryId: videos.categoryId,
      categoryName: categories.name,
      categorySlug: categories.slug,
      title: videos.title,
      description: videos.description,
      thumbnailKey: videos.thumbnailKey,
      thumbnailUrl: videos.thumbnailUrl,
      videoKey: videos.videoKey,
      videoUrl: videos.videoUrl,
      durationSeconds: videos.durationSeconds,
      status: videos.status,
      isPublicGuest: videos.isPublicGuest,
      viewsCount: videos.viewsCount,
      createdAt: videos.createdAt,
      updatedAt: videos.updatedAt,
    })
    .from(videos)
    .innerJoin(users, eq(videos.creatorId, users.id))
    .leftJoin(categories, eq(videos.categoryId, categories.id))
    .where(eq(videos.creatorId, creatorId))
    .orderBy(desc(videos.updatedAt));

  const mapped: CreatorVideoDTO[] = await Promise.all(
    rows.map(async (row) => ({
      id: row.id,
      creatorId: row.creatorId,
      creatorName: row.creatorName,
      creatorAvatarUrl: row.creatorAvatarUrl,
      categoryId: row.categoryId,
      categoryName: row.categoryName,
      categorySlug: row.categorySlug,
      title: row.title,
      description: row.description,
      thumbnailKey: row.thumbnailKey,
      thumbnailUrl: await resolveThumbnailUrl(
        row.thumbnailKey,
        row.thumbnailUrl
      ),
      videoKey: row.videoKey,
      videoUrl: row.videoUrl,
      durationSeconds: row.durationSeconds,
      status: row.status,
      isPublicGuest: row.isPublicGuest,
      viewsCount: row.viewsCount,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }))
  );

  const metrics: CreatorMetrics = {
    totalVideos: mapped.length,
    publishedVideos: mapped.filter((v) => v.status === "published").length,
    draftVideos: mapped.filter((v) => v.status === "draft").length,
    totalViews: mapped.reduce((sum, v) => sum + v.viewsCount, 0),
  };

  return { videos: mapped, metrics };
}

export async function getPublicCreatorProfile(
  creatorId: string,
  includeMembersOnly: boolean
): Promise<{ creator: PublicUser; videos: VideoCardDTO[] } | null> {
  try {
    const [creatorRow] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        role: users.role,
        bio: users.bio,
        avatarUrl: users.avatarUrl,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(and(eq(users.id, creatorId), eq(users.role, "creator")))
      .limit(1);

    if (!creatorRow) return null;

    const conditions = [
      eq(videos.creatorId, creatorId),
      eq(videos.status, "published"),
    ];
    if (!includeMembersOnly) {
      conditions.push(eq(videos.isPublicGuest, true));
    }

    const videoRows = await db
      .select({
        id: videos.id,
        creatorId: videos.creatorId,
        creatorName: users.fullName,
        creatorAvatarUrl: users.avatarUrl,
        categoryId: videos.categoryId,
        categoryName: categories.name,
        categorySlug: categories.slug,
        title: videos.title,
        description: videos.description,
        thumbnailKey: videos.thumbnailKey,
        thumbnailUrl: videos.thumbnailUrl,
        durationSeconds: videos.durationSeconds,
        status: videos.status,
        isPublicGuest: videos.isPublicGuest,
        viewsCount: videos.viewsCount,
        createdAt: videos.createdAt,
        updatedAt: videos.updatedAt,
      })
      .from(videos)
      .innerJoin(users, eq(videos.creatorId, users.id))
      .leftJoin(categories, eq(videos.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(desc(videos.createdAt));

    return {
      creator: {
        ...creatorRow,
        createdAt: creatorRow.createdAt.toISOString(),
      },
      videos: await Promise.all(
        videoRows.map(async (row) => ({
          id: row.id,
          creatorId: row.creatorId,
          creatorName: row.creatorName,
          creatorAvatarUrl: row.creatorAvatarUrl,
          categoryId: row.categoryId,
          categoryName: row.categoryName,
          categorySlug: row.categorySlug,
          title: row.title,
          description: row.description,
          thumbnailUrl: await resolveThumbnailUrl(
            row.thumbnailKey,
            row.thumbnailUrl
          ),
          durationSeconds: row.durationSeconds,
          status: row.status,
          isPublicGuest: row.isPublicGuest,
          viewsCount: row.viewsCount,
          createdAt: row.createdAt.toISOString(),
          updatedAt: row.updatedAt.toISOString(),
        }))
      ),
    };
  } catch (err) {
    console.error("[db] getPublicCreatorProfile failed:", err);
    return null;
  }
}

export async function listUserWatchlist(userId: string): Promise<VideoCardDTO[]> {
  try {
    const rows = await db
      .select({
        id: videos.id,
        creatorId: videos.creatorId,
        creatorName: users.fullName,
        creatorAvatarUrl: users.avatarUrl,
        categoryId: videos.categoryId,
        categoryName: categories.name,
        categorySlug: categories.slug,
        title: videos.title,
        description: videos.description,
        thumbnailKey: videos.thumbnailKey,
        thumbnailUrl: videos.thumbnailUrl,
        durationSeconds: videos.durationSeconds,
        status: videos.status,
        isPublicGuest: videos.isPublicGuest,
        viewsCount: videos.viewsCount,
        createdAt: videos.createdAt,
        updatedAt: videos.updatedAt,
      })
      .from(watchlist)
      .innerJoin(videos, eq(watchlist.videoId, videos.id))
      .innerJoin(users, eq(videos.creatorId, users.id))
      .leftJoin(categories, eq(videos.categoryId, categories.id))
      .where(and(eq(watchlist.userId, userId), eq(videos.status, "published")))
      .orderBy(desc(watchlist.createdAt));

    return await Promise.all(
      rows.map(async (row) => ({
        id: row.id,
        creatorId: row.creatorId,
        creatorName: row.creatorName,
        creatorAvatarUrl: row.creatorAvatarUrl,
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        categorySlug: row.categorySlug,
        title: row.title,
        description: row.description,
        thumbnailUrl: await resolveThumbnailUrl(
          row.thumbnailKey,
          row.thumbnailUrl
        ),
        durationSeconds: row.durationSeconds,
        status: row.status,
        isPublicGuest: row.isPublicGuest,
        viewsCount: row.viewsCount,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }))
    );
  } catch (err) {
    console.error("[db] listUserWatchlist failed:", err);
    return [];
  }
}

export async function isVideoInWatchlist(
  userId: string,
  videoId: string
): Promise<boolean> {
  try {
    const [row] = await db
      .select({ videoId: watchlist.videoId })
      .from(watchlist)
      .where(and(eq(watchlist.userId, userId), eq(watchlist.videoId, videoId)))
      .limit(1);
    return Boolean(row);
  } catch {
    return false;
  }
}

export async function listUserWatchlistIds(userId: string): Promise<string[]> {
  try {
    const rows = await db
      .select({ videoId: watchlist.videoId })
      .from(watchlist)
      .where(eq(watchlist.userId, userId));
    return rows.map((r) => r.videoId);
  } catch {
    return [];
  }
}

export interface WatchFeedVideo {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  durationSeconds: number;
  categoryName: string | null;
  viewsCount: number;
  status: "draft" | "published";
  isPublicGuest: boolean;
  createdAt: string;
  creatorId: string;
  creatorName: string;
  creatorAvatarUrl: string | null;
  creatorBio: string;
}

export async function listWatchFeedVideos(params: {
  excludeVideoId: string;
  categoryId: number | null;
  isAuthenticated: boolean;
  limit?: number;
}): Promise<WatchFeedVideo[]> {
  const conditions = [
    eq(videos.status, "published"),
    sql`${videos.id} <> ${params.excludeVideoId}`,
  ];
  if (!params.isAuthenticated) {
    conditions.push(eq(videos.isPublicGuest, true));
  }

  try {
    const rows = await db
      .select({
        id: videos.id,
        creatorId: videos.creatorId,
        creatorName: users.fullName,
        creatorAvatarUrl: users.avatarUrl,
        creatorBio: users.bio,
        categoryName: categories.name,
        title: videos.title,
        description: videos.description,
        thumbnailKey: videos.thumbnailKey,
        thumbnailUrl: videos.thumbnailUrl,
        durationSeconds: videos.durationSeconds,
        status: videos.status,
        isPublicGuest: videos.isPublicGuest,
        viewsCount: videos.viewsCount,
        createdAt: videos.createdAt,
      })
      .from(videos)
      .innerJoin(users, eq(videos.creatorId, users.id))
      .leftJoin(categories, eq(videos.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(
        params.categoryId
          ? desc(
              sql`CASE WHEN ${videos.categoryId} = ${params.categoryId} THEN 1 ELSE 0 END`
            )
          : desc(videos.viewsCount),
        desc(videos.viewsCount)
      )
      .limit(params.limit ?? 15);

    return await Promise.all(
      rows.map(async (row) => ({
        id: row.id,
        title: row.title,
        description: row.description,
        thumbnailUrl: await resolveThumbnailUrl(
          row.thumbnailKey,
          row.thumbnailUrl
        ),
        durationSeconds: row.durationSeconds,
        categoryName: row.categoryName,
        viewsCount: row.viewsCount,
        status: row.status,
        isPublicGuest: row.isPublicGuest,
        createdAt: row.createdAt.toISOString(),
        creatorId: row.creatorId,
        creatorName: row.creatorName,
        creatorAvatarUrl: row.creatorAvatarUrl,
        creatorBio: row.creatorBio,
      }))
    );
  } catch {
    return [];
  }
}

export async function listRelatedVideos(params: {
  excludeVideoId: string;
  categoryId: number | null;
  isAuthenticated: boolean;
  limit?: number;
}): Promise<VideoCardDTO[]> {
  const conditions = [
    eq(videos.status, "published"),
    sql`${videos.id} <> ${params.excludeVideoId}`,
  ];
  if (!params.isAuthenticated) {
    conditions.push(eq(videos.isPublicGuest, true));
  }

  try {
    const rows = await db
      .select({
        id: videos.id,
        creatorId: videos.creatorId,
        creatorName: users.fullName,
        creatorAvatarUrl: users.avatarUrl,
        categoryId: videos.categoryId,
        categoryName: categories.name,
        categorySlug: categories.slug,
        title: videos.title,
        description: videos.description,
        thumbnailKey: videos.thumbnailKey,
        thumbnailUrl: videos.thumbnailUrl,
        durationSeconds: videos.durationSeconds,
        status: videos.status,
        isPublicGuest: videos.isPublicGuest,
        viewsCount: videos.viewsCount,
        createdAt: videos.createdAt,
        updatedAt: videos.updatedAt,
      })
      .from(videos)
      .innerJoin(users, eq(videos.creatorId, users.id))
      .leftJoin(categories, eq(videos.categoryId, categories.id))
      .where(and(...conditions))
      .orderBy(
        params.categoryId
          ? desc(sql`CASE WHEN ${videos.categoryId} = ${params.categoryId} THEN 1 ELSE 0 END`)
          : desc(videos.viewsCount),
        desc(videos.viewsCount)
      )
      .limit(params.limit ?? 4);

    return await Promise.all(
      rows.map(async (row) => ({
        id: row.id,
        creatorId: row.creatorId,
        creatorName: row.creatorName,
        creatorAvatarUrl: row.creatorAvatarUrl,
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        categorySlug: row.categorySlug,
        title: row.title,
        description: row.description,
        thumbnailUrl: await resolveThumbnailUrl(
          row.thumbnailKey,
          row.thumbnailUrl
        ),
        durationSeconds: row.durationSeconds,
        status: row.status,
        isPublicGuest: row.isPublicGuest,
        viewsCount: row.viewsCount,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      }))
    );
  } catch {
    return [];
  }
}
