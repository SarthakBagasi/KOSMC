import { expect, test } from "@playwright/test";

test.describe("KOSMC Stream — Guest & Unauthenticated RBAC", () => {
  test("landing page displays pitch, three entry cards, and role matrix", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("link", { name: /Join as a Creator/i })
    ).toHaveAttribute("href", "/sign-up?role=creator");
    await expect(
      page.getByRole("link", { name: /Join as an Audience Member/i })
    ).toHaveAttribute("href", "/sign-up?role=audience");
    await expect(
      page.getByRole("link", { name: /Continue as Guest/i })
    ).toHaveAttribute("href", "/browse");

    await expect(page.getByText(/Compare Access Levels/i)).toBeVisible();
  });

  test("guest is blocked from /creator, /watchlist, and /profile", async ({
    page,
  }) => {
    for (const route of ["/creator", "/watchlist", "/profile"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/sign-in/);
    }
  });

  test("guest receives 401/503 on protected mutation APIs", async ({
    request,
  }) => {
    const createRes = await request.post("/api/videos", {
      data: {
        title: "Unauthorized Attempt",
        durationSeconds: 120,
        videoUrl: "https://example.com/demo.mp4",
      },
    });
    expect([401, 503]).toContain(createRes.status());

    const uploadRes = await request.post("/api/uploads?route=video", {
      data: {
        phase: "begin",
        file: { name: "demo.mp4", type: "video/mp4", size: 1024 },
      },
    });
    expect([401, 503]).toContain(uploadRes.status());

    const watchlistRes = await request.post("/api/watchlist", {
      data: { videoId: "11111111-1111-4111-8111-111111111111" },
    });
    expect([401, 503]).toContain(watchlistRes.status());
  });

  test("guest clicking Watchlist on public watch page sees sign-in prompt modal", async ({
    page,
  }) => {
    const watchId = process.env.E2E_PUBLIC_VIDEO_ID;
    test.skip(!watchId, "Set E2E_PUBLIC_VIDEO_ID (seeded DB) to run modal test");

    await page.goto(`/watch/${watchId}`);
    await page.getByTestId("watchlist-button").click();
    await expect(page.getByTestId("auth-prompt-modal")).toBeVisible();
  });
});

test.describe("KOSMC Stream — Authenticated Audience RBAC", () => {
  test.use({
    storageState: process.env.E2E_AUDIENCE_STATE || undefined,
  });

  test("audience is blocked from /creator and creator mutations with 403", async ({
    page,
    request,
  }) => {
    test.skip(
      !process.env.E2E_AUDIENCE_STATE,
      "Set E2E_AUDIENCE_STATE (Clerk audience storageState) to run."
    );

    await page.goto("/creator");
    await expect(page).toHaveURL(/\/browse/);

    const createRes = await request.post("/api/videos", {
      data: {
        title: "Forbidden Audience Upload",
        durationSeconds: 120,
        videoUrl: "https://example.com/demo.mp4",
      },
    });
    expect(createRes.status()).toBe(403);

    const uploadRes = await request.post("/api/uploads?route=video", {
      data: {
        phase: "begin",
        file: { name: "demo.mp4", type: "video/mp4", size: 1024 },
      },
    });
    expect(uploadRes.status()).toBe(403);
  });
});

test.describe("KOSMC Stream — Authenticated Creator Ownership & CRUD", () => {
  test.use({
    storageState: process.env.E2E_CREATOR_STATE || undefined,
  });

  test("creator can create, edit, publish/unpublish, and delete own video; blocked from another creator's video", async ({
    request,
  }) => {
    test.skip(
      !process.env.E2E_CREATOR_STATE,
      "Set E2E_CREATOR_STATE (Clerk creator storageState) to run."
    );

    // 1. Create
    const createdRes = await request.post("/api/videos", {
      data: {
        title: "Playwright E2E Short Film",
        description: "Created by automated test suite.",
        durationSeconds: 180,
        status: "draft",
        isPublicGuest: true,
        videoUrl:
          "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
      },
    });
    expect(createdRes.status()).toBe(201);
    const { video } = await createdRes.json();

    // 2. Edit & publish
    const patchRes = await request.patch(`/api/videos/${video.id}`, {
      data: { title: "Playwright E2E Short Film (Published)", status: "published" },
    });
    expect(patchRes.status()).toBe(200);

    // 3. Unpublish
    const unpubRes = await request.patch(`/api/videos/${video.id}`, {
      data: { status: "draft" },
    });
    expect(unpubRes.status()).toBe(200);

    // 4. Delete
    const deleteRes = await request.delete(`/api/videos/${video.id}`);
    expect(deleteRes.status()).toBe(200);

    // 5. Blocked from another creator's video (403)
    const otherVideoId = process.env.E2E_OTHER_CREATOR_VIDEO_ID;
    if (otherVideoId) {
      const forbiddenPatch = await request.patch(`/api/videos/${otherVideoId}`, {
        data: { title: "Hijack Attempt" },
      });
      expect(forbiddenPatch.status()).toBe(403);

      const forbiddenDelete = await request.delete(
        `/api/videos/${otherVideoId}`
      );
      expect(forbiddenDelete.status()).toBe(403);
    }
  });
});
