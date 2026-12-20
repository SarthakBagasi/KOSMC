export type UserRole = "creator" | "audience";
export type VideoStatus = "draft" | "published";

export interface PublicUser {
  id: string;
  fullName: string;
  role: UserRole;
  bio: string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface CategoryDTO {
  id: number;
  name: string;
  slug: string;
}

export interface VideoCardDTO {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorAvatarUrl: string | null;
  categoryId: number | null;
  categoryName: string | null;
  categorySlug: string | null;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  durationSeconds: number;
  status: VideoStatus;
  isPublicGuest: boolean;
  viewsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreatorVideoDTO extends VideoCardDTO {
  thumbnailKey: string | null;
  videoKey: string | null;
  videoUrl: string | null;
}

export interface CreatorMetrics {
  totalVideos: number;
  publishedVideos: number;
  draftVideos: number;
  totalViews: number;
}

export interface PlaybackResponse {
  videoId: string;
  url: string;
  expiresIn: number | null;
  expiresAt?: string | null;
  source: "blob" | "external";
}
