import type { UserRole, VideoStatus } from "@/types";

export interface AccessUser {
  id: string;
  role: UserRole;
}

export interface AccessVideo {
  creatorId: string;
  status: VideoStatus;
  isPublicGuest: boolean;
}

export function isCreator(user: AccessUser | null | undefined): boolean {
  return Boolean(user && user.role === "creator");
}

export function isOwner(
  user: AccessUser | null | undefined,
  video: Pick<AccessVideo, "creatorId">
): boolean {
  return Boolean(user && user.id === video.creatorId);
}

/**
 * Pure authorization predicate for viewing video metadata & playback.
 * - `published` + `isPublicGuest`: Guest, Audience, Creator allowed
 * - `published` + `!isPublicGuest`: Any authenticated user allowed
 * - `draft`: Owning creator only
 */
export function canViewVideo(
  user: AccessUser | null | undefined,
  video: AccessVideo
): { allowed: true } | { allowed: false; status: 401 | 403; reason: string } {
  if (video.status === "draft") {
    if (!user) {
      return {
        allowed: false,
        status: 401,
        reason: "Authentication required to access this video.",
      };
    }
    if (user.role !== "creator" || user.id !== video.creatorId) {
      return {
        allowed: false,
        status: 403,
        reason: "You do not have permission to view this draft.",
      };
    }
    return { allowed: true };
  }

  // Published video
  if (video.isPublicGuest) {
    return { allowed: true };
  }

  if (!user) {
    return {
      allowed: false,
      status: 401,
      reason: "Sign in to watch this members-only video.",
    };
  }

  return { allowed: true };
}

/**
 * Pure authorization predicate for creating videos or requesting upload URLs.
 */
export function canCreateVideo(
  user: AccessUser | null | undefined
): { allowed: true } | { allowed: false; status: 401 | 403; reason: string } {
  if (!user) {
    return { allowed: false, status: 401, reason: "Authentication required." };
  }
  if (user.role !== "creator") {
    return {
      allowed: false,
      status: 403,
      reason: "Creator role is required for this action.",
    };
  }
  return { allowed: true };
}

/**
 * Pure authorization predicate for editing/publishing/deleting a video.
 */
export function canManageVideo(
  user: AccessUser | null | undefined,
  video: Pick<AccessVideo, "creatorId">
): { allowed: true } | { allowed: false; status: 401 | 403; reason: string } {
  if (!user) {
    return { allowed: false, status: 401, reason: "Authentication required." };
  }
  if (user.role !== "creator") {
    return {
      allowed: false,
      status: 403,
      reason: "Only creators can modify videos.",
    };
  }
  if (user.id !== video.creatorId) {
    return {
      allowed: false,
      status: 403,
      reason: "You can only manage videos you own.",
    };
  }
  return { allowed: true };
}

/**
 * Validates role assignment on onboarding: role can ONLY be set once.
 */
export function canAssignInitialRole(existingRole: UserRole | null | undefined): boolean {
  return existingRole !== "creator" && existingRole !== "audience";
}

export function getRoleHomePath(role: UserRole | null | undefined): string {
  if (role === "creator") return "/creator";
  if (role === "audience") return "/browse";
  return "/onboarding";
}

export function parseClerkMetadataRole(metadata: unknown): UserRole | null {
  if (!metadata || typeof metadata !== "object") return null;
  const role = (metadata as { role?: unknown }).role;
  if (role === "creator" || role === "audience") return role;
  return null;
}
