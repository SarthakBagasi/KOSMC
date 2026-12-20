import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb } from "./index";
import { categories, users, videos } from "./schema";

const SEED_CATEGORIES = [
  { name: "Sci-Fi & Speculative", slug: "sci-fi" },
  { name: "Documentary", slug: "documentary" },
  { name: "Animation & Shorts", slug: "animation" },
  { name: "Action & Thriller", slug: "action" },
  { name: "Cinematography & Art", slug: "cinematography" },
];

const SEED_USERS = [
  {
    clerkId: "user_demo_creator_aria",
    fullName: "Aria Vance",
    email: "aria.vance@kosmc.demo",
    role: "creator" as const,
    bio: "Independent sci-fi director and cinematographer crafting atmospheric short films, visual essays, and anamorphic worlds for KOSMC Stream.",
    avatarUrl: "https://api.dicebear.com/9.x/initials/svg?seed=AV&backgroundColor=1e3a8a&textColor=ffffff",
  },
  {
    clerkId: "user_demo_creator_marcus",
    fullName: "Marcus Solis",
    email: "marcus.solis@kosmc.demo",
    role: "creator" as const,
    bio: "Documentary filmmaker capturing wild coastlines, kinetic architecture, and human stories at the edge of light.",
    avatarUrl: "https://api.dicebear.com/9.x/initials/svg?seed=MS&backgroundColor=1e293b&textColor=60a5fa",
  },
  {
    clerkId: "user_demo_audience_elena",
    fullName: "Elena Park",
    email: "elena.park@kosmc.demo",
    role: "audience" as const,
    bio: "Cinema enthusiast curating late-night sci-fi shorts and independent documentaries.",
    avatarUrl: "https://api.dicebear.com/9.x/initials/svg?seed=EP&backgroundColor=0f172a&textColor=93c5fd",
  },
];

// Publicly accessible, CORS-friendly demo MP4 streams verified to support HTTP 206 range requests
const PUBLIC_MP4 = {
  sintelTrailer: "https://media.w3.org/2010/05/sintel/trailer.mp4",
  tearsOfSteel: "https://test-videos.co.uk/vids/sintel/mp4/h264/720/Sintel_720_10s_1MB.mp4",
  bigBuckBunny: "https://media.w3.org/2010/05/bunny/trailer.mp4",
  elephantsDream: "https://test-videos.co.uk/vids/jellyfish/mp4/h264/720/Jellyfish_720_10s_1MB.mp4",
  forBiggerBlazes: "https://www.w3schools.com/html/mov_bbb.mp4",
  forBiggerEscapes: "https://vjs.zencdn.net/v/oceans.mp4",
  forBiggerJoyrides: "https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_1MB.mp4",
  subaruOutback: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
};

const THUMBS = {
  orbit: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1280&h=720&q=80",
  cyber: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1280&h=720&q=80",
  ocean: "https://images.unsplash.com/photo-1505118380757-91f5f5632de0?auto=format&fit=crop&w=1280&h=720&q=80",
  neon: "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1280&h=720&q=80",
  desert: "https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1280&h=720&q=80",
  mountain: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1280&h=720&q=80",
  cinema: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1280&h=720&q=80",
  forest: "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1280&h=720&q=80",
};

async function seed() {
  const db = getDb();
  console.log("Seeding KOSMC Stream database...");

  // 1. Seed categories (idempotent)
  for (const cat of SEED_CATEGORIES) {
    await db
      .insert(categories)
      .values(cat)
      .onConflictDoNothing({ target: categories.slug });
  }
  const allCategories = await db.select().from(categories);
  const categoryBySlug = new Map(allCategories.map((c) => [c.slug, c.id]));

  // 2. Seed users (idempotent)
  for (const u of SEED_USERS) {
    await db
      .insert(users)
      .values(u)
      .onConflictDoNothing({ target: users.clerkId });
  }
  const [aria] = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, "user_demo_creator_aria"));
  const [marcus] = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, "user_demo_creator_marcus"));

  if (!aria || !marcus) {
    throw new Error("Failed to resolve seeded creators.");
  }

  // 3. Seed videos (avoid duplicates by checking title + creatorId)
  const seedVideos = [
    {
      creatorId: aria.id,
      categoryId: categoryBySlug.get("sci-fi") ?? null,
      title: "Echoes of Meridian",
      description:
        "An orbital cartographer intercepts a repeating harmonic signal from the dark side of a frozen moon, forcing her to choose between mission protocol and discovery.",
      thumbnailUrl: THUMBS.orbit,
      videoUrl: PUBLIC_MP4.tearsOfSteel,
      durationSeconds: 734,
      status: "published" as const,
      isPublicGuest: true,
      viewsCount: 18420,
    },
    {
      creatorId: aria.id,
      categoryId: categoryBySlug.get("animation") ?? null,
      title: "Glass Horizon",
      description:
        "A visually arresting animated fable about a lone traveler crossing a crystalline desert to restore light to a forgotten observatory.",
      thumbnailUrl: THUMBS.desert,
      videoUrl: PUBLIC_MP4.sintelTrailer,
      durationSeconds: 888,
      status: "published" as const,
      isPublicGuest: true,
      viewsCount: 12305,
    },
    {
      creatorId: marcus.id,
      categoryId: categoryBySlug.get("documentary") ?? null,
      title: "Salt & Iron: North Atlantic",
      description:
        "Filmed over three brutal winters along remote basalt cliffs, this portrait follows lighthouse engineers preserving analog beacons in a digital age.",
      thumbnailUrl: THUMBS.ocean,
      videoUrl: PUBLIC_MP4.forBiggerEscapes,
      durationSeconds: 912,
      status: "published" as const,
      isPublicGuest: true,
      viewsCount: 9840,
    },
    {
      creatorId: marcus.id,
      categoryId: categoryBySlug.get("action") ?? null,
      title: "Afterglow Run",
      description:
        "High-contrast night cinematography through rain-slicked expressways as a courier races the clock before dawn sweeps across the skyline.",
      thumbnailUrl: THUMBS.neon,
      videoUrl: PUBLIC_MP4.forBiggerJoyrides,
      durationSeconds: 615,
      status: "published" as const,
      isPublicGuest: true,
      viewsCount: 7412,
    },
    {
      creatorId: aria.id,
      categoryId: categoryBySlug.get("cinematography") ?? null,
      title: "Static & Velvet",
      description:
        "Members-only director's cut exploring tungsten lighting ratios, anamorphic lens flares, and sound design minimalism inside a brutalist theater.",
      thumbnailUrl: THUMBS.cinema,
      videoUrl: PUBLIC_MP4.elephantsDream,
      durationSeconds: 653,
      status: "published" as const,
      isPublicGuest: false,
      viewsCount: 3190,
    },
    {
      creatorId: marcus.id,
      categoryId: categoryBySlug.get("documentary") ?? null,
      title: "Timberline Silence",
      description:
        "An acoustic journey deep into old-growth alpine valleys documenting seasonal migration and the fragile stillness before snowfall.",
      thumbnailUrl: THUMBS.mountain,
      videoUrl: PUBLIC_MP4.subaruOutback,
      durationSeconds: 540,
      status: "published" as const,
      isPublicGuest: true,
      viewsCount: 5620,
    },
    {
      creatorId: aria.id,
      categoryId: categoryBySlug.get("sci-fi") ?? null,
      title: "Cobalt Protocol (Rough Cut)",
      description:
        "Private work-in-progress edit of our upcoming cyberpunk anthology pilot. Color grade and spatial mix pending.",
      thumbnailUrl: THUMBS.cyber,
      videoUrl: PUBLIC_MP4.forBiggerBlazes,
      durationSeconds: 420,
      status: "draft" as const,
      isPublicGuest: false,
      viewsCount: 0,
    },
    {
      creatorId: marcus.id,
      categoryId: categoryBySlug.get("animation") ?? null,
      title: "Canopy Nocturne (Draft)",
      description:
        "Experimental animated nature vignette awaiting final orchestral score.",
      thumbnailUrl: THUMBS.forest,
      videoUrl: PUBLIC_MP4.bigBuckBunny,
      durationSeconds: 596,
      status: "draft" as const,
      isPublicGuest: false,
      viewsCount: 0,
    },
  ];

  const existingVideos = await db
    .select({ title: videos.title, creatorId: videos.creatorId })
    .from(videos);
  const existingKeys = new Set(
    existingVideos.map((v) => `${v.creatorId}:${v.title}`)
  );

  let insertedCount = 0;
  for (const v of seedVideos) {
    const key = `${v.creatorId}:${v.title}`;
    if (!existingKeys.has(key)) {
      await db.insert(videos).values(v);
      insertedCount++;
    }
  }

  console.log(
    `Seed complete: ${SEED_CATEGORIES.length} categories, ${SEED_USERS.length} users, ${insertedCount} new videos inserted.`
  );
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
