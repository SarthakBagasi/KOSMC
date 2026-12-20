import { describe, expect, it } from "vitest";
import {
  canAssignInitialRole,
  canCreateVideo,
  canManageVideo,
  canViewVideo,
  getRoleHomePath,
  parseClerkMetadataRole,
} from "@/lib/access";

const CREATOR_A = { id: "creator-a", role: "creator" as const };
const CREATOR_B = { id: "creator-b", role: "creator" as const };
const AUDIENCE = { id: "audience-1", role: "audience" as const };

describe("RBAC & Ownership Guards", () => {
  describe("canViewVideo", () => {
    it("allows Guest, Audience, and Creator to view published public videos", () => {
      const video = {
        creatorId: CREATOR_A.id,
        status: "published" as const,
        isPublicGuest: true,
      };
      expect(canViewVideo(null, video).allowed).toBe(true);
      expect(canViewVideo(AUDIENCE, video).allowed).toBe(true);
      expect(canViewVideo(CREATOR_B, video).allowed).toBe(true);
    });

    it("blocks Guest with 401 from published members-only videos", () => {
      const video = {
        creatorId: CREATOR_A.id,
        status: "published" as const,
        isPublicGuest: false,
      };
      const guestResult = canViewVideo(null, video);
      expect(guestResult.allowed).toBe(false);
      if (!guestResult.allowed) expect(guestResult.status).toBe(401);

      expect(canViewVideo(AUDIENCE, video).allowed).toBe(true);
      expect(canViewVideo(CREATOR_B, video).allowed).toBe(true);
    });

    it("allows only the owning Creator to view draft videos", () => {
      const draft = {
        creatorId: CREATOR_A.id,
        status: "draft" as const,
        isPublicGuest: false,
      };
      const guestResult = canViewVideo(null, draft);
      expect(guestResult.allowed).toBe(false);
      if (!guestResult.allowed) expect(guestResult.status).toBe(401);

      const audienceResult = canViewVideo(AUDIENCE, draft);
      expect(audienceResult.allowed).toBe(false);
      if (!audienceResult.allowed) expect(audienceResult.status).toBe(403);

      const otherCreatorResult = canViewVideo(CREATOR_B, draft);
      expect(otherCreatorResult.allowed).toBe(false);
      if (!otherCreatorResult.allowed) expect(otherCreatorResult.status).toBe(403);

      expect(canViewVideo(CREATOR_A, draft).allowed).toBe(true);
    });
  });

  describe("canCreateVideo", () => {
    it("allows only authenticated creators", () => {
      const guest = canCreateVideo(null);
      expect(guest.allowed).toBe(false);
      if (!guest.allowed) expect(guest.status).toBe(401);

      const audience = canCreateVideo(AUDIENCE);
      expect(audience.allowed).toBe(false);
      if (!audience.allowed) expect(audience.status).toBe(403);

      expect(canCreateVideo(CREATOR_A).allowed).toBe(true);
    });
  });

  describe("canManageVideo", () => {
    it("prevents Audience and non-owning Creators from editing or deleting", () => {
      const video = { creatorId: CREATOR_A.id };

      const guest = canManageVideo(null, video);
      expect(guest.allowed).toBe(false);
      if (!guest.allowed) expect(guest.status).toBe(401);

      const audience = canManageVideo(AUDIENCE, video);
      expect(audience.allowed).toBe(false);
      if (!audience.allowed) expect(audience.status).toBe(403);

      const otherCreator = canManageVideo(CREATOR_B, video);
      expect(otherCreator.allowed).toBe(false);
      if (!otherCreator.allowed) expect(otherCreator.status).toBe(403);

      expect(canManageVideo(CREATOR_A, video).allowed).toBe(true);
    });
  });

  describe("Role locking helpers", () => {
    it("allows initial role assignment only when unassigned", () => {
      expect(canAssignInitialRole(null)).toBe(true);
      expect(canAssignInitialRole(undefined)).toBe(true);
      expect(canAssignInitialRole("audience")).toBe(false);
      expect(canAssignInitialRole("creator")).toBe(false);
    });

    it("parses Clerk metadata role safely", () => {
      expect(parseClerkMetadataRole({ role: "creator" })).toBe("creator");
      expect(parseClerkMetadataRole({ role: "audience" })).toBe("audience");
      expect(parseClerkMetadataRole({ role: "admin" })).toBeNull();
      expect(parseClerkMetadataRole(null)).toBeNull();
    });

    it("maps roles to home routes", () => {
      expect(getRoleHomePath("creator")).toBe("/creator");
      expect(getRoleHomePath("audience")).toBe("/browse");
      expect(getRoleHomePath(null)).toBe("/onboarding");
    });
  });
});
