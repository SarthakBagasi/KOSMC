import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clapperboard,
  Compass,
  Minus,
  Play,
  ShieldCheck,
} from "lucide-react";
import { listBrowseVideos, listCategories } from "@/lib/queries";
import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { LandingInteractive } from "@/components/LandingInteractive";
import { HeroBackdropSlider } from "@/components/HeroBackdropSlider";
import { SpotlightCard } from "@/components/SpotlightCard";

export const dynamic = "force-dynamic";

const MATRIX_GROUPS = [
  {
    group: "Discovery & Playback",
    rows: [
      {
        capability: "Browse public catalog & creator profiles",
        creator: true,
        audience: true,
        guest: true,
      },
      {
        capability: "Watch public guest videos",
        creator: true,
        audience: true,
        guest: true,
      },
      {
        capability: "Watch members-only premieres",
        creator: true,
        audience: true,
        guest: false,
      },
    ],
  },
  {
    group: "Personalization",
    rows: [
      {
        capability: "Save videos to personal Watchlist",
        creator: true,
        audience: true,
        guest: false,
      },
      {
        capability: "Edit profile & bio",
        creator: true,
        audience: true,
        guest: false,
      },
    ],
  },
  {
    group: "Creator Studio",
    rows: [
      {
        capability: "Upload videos & thumbnails to Upstash Blob",
        creator: true,
        audience: false,
        guest: false,
      },
      {
        capability: "Manage drafts, publish & analytics",
        creator: true,
        audience: false,
        guest: false,
      },
    ],
  },
];

export default async function LandingPage() {
  const [previewVideos, categories] = await Promise.all([
    listBrowseVideos({ isAuthenticated: false, limit: 12 }),
    listCategories(),
  ]);

  const backdropImages = previewVideos
    .map((v) => v.thumbnailUrl)
    .filter((u): u is string => Boolean(u));

  return (
    <div className="ambient-hero relative flex min-h-screen flex-col overflow-x-clip">
      <SiteHeader />

      {/* Full-bleed crossfading Apple TV+ / MUBI style hero backdrop */}
      <section className="relative overflow-hidden border-b border-white/[0.06]">
        <HeroBackdropSlider images={backdropImages} intensity="hero" />

        <div className="animate-fade-up relative mx-auto max-w-4xl px-4 pb-10 pt-10 text-center sm:px-6 sm:pb-12 sm:pt-14 lg:px-8">
          {/* Subtle localized dark halo strictly behind text — keeps outer photography vivid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-6 inset-y-4 -z-10 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(11,13,16,0.68)_0%,rgba(11,13,16,0.38)_52%,transparent_78%)] blur-xl"
          />

          <h1 className="text-4xl font-bold tracking-tight text-white [text-shadow:0_4px_28px_rgba(0,0,0,0.85)] sm:text-5xl lg:text-6xl lg:leading-[1.06]">
            Stream the next wave of{" "}
            <span className="bg-gradient-to-r from-sky-200 via-blue-300 to-indigo-200 bg-clip-text text-transparent [filter:drop-shadow(0_4px_20px_rgba(0,0,0,0.85))]">
              independent cinema
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm font-medium leading-relaxed text-white/90 [text-shadow:0_2px_16px_rgba(0,0,0,0.92)] sm:text-base">
            Discover bold short films, documentaries, and visual worlds on a
            theater-grade OTT platform. Creators publish directly via private
            signed delivery; audiences stream without interruptions.
          </p>

          {/* Primary OTT Hero CTAs */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/browse"
              className="group inline-flex h-12 items-center gap-2.5 rounded-full bg-white px-7 text-sm font-semibold text-[#0B0D10] shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition-all duration-200 hover:scale-[1.03] hover:bg-blue-50 active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-[#0B0D10] translate-x-[1px]" />
              Start Watching
            </Link>
            <Link
              href="/sign-up?role=creator"
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-[#0B0D10]/55 px-6 text-sm font-medium text-white shadow-[0_8px_24px_rgba(0,0,0,0.3)] ring-1 ring-white/20 backdrop-blur-md transition-all duration-200 hover:bg-[#0B0D10]/75 hover:ring-white/40"
            >
              <Clapperboard className="h-4 w-4 text-sky-300" />
              Open Creator Studio
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
          </div>

          {/* Clean editorial genre links (no pill clutter) */}
          {categories.length > 0 && (
            <nav
              aria-label="Browse genres"
              className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-xs font-medium text-white/80 [text-shadow:0_2px_10px_rgba(0,0,0,0.85)]"
            >
              {categories.map((cat, idx) => (
                <span key={cat.id} className="inline-flex items-center gap-2">
                  <Link
                    href={`/browse?category=${encodeURIComponent(cat.slug)}`}
                    className="relative transition-colors duration-200 hover:text-white after:absolute after:-bottom-0.5 after:left-0 after:h-px after:w-0 after:bg-sky-300 after:transition-all after:duration-200 hover:after:w-full"
                  >
                    {cat.name}
                  </Link>
                  {idx < categories.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="text-white/35"
                    >
                      ·
                    </span>
                  )}
                </span>
              ))}
            </nav>
          )}

          {/* Minimal unboxed catalog metrics */}
          <div className="mx-auto mt-8 flex max-w-md items-center justify-center divide-x divide-white/20 [text-shadow:0_2px_12px_rgba(0,0,0,0.85)]">
            <div className="flex-1 px-4">
              <p className="text-lg font-bold tabular-nums text-white sm:text-xl">
                {previewVideos.length > 0 ? `${previewVideos.length}+` : "8+"}
              </p>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/70">
                Originals
              </p>
            </div>
            <div className="flex-1 px-4">
              <p className="text-lg font-bold tabular-nums text-white sm:text-xl">
                {categories.length || 5}
              </p>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/70">
                Genres
              </p>
            </div>
            <div className="flex-1 px-4">
              <p className="text-lg font-bold text-sky-300 sm:text-xl">
                0 Ads
              </p>
              <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/70">
                Pure Cinema
              </p>
            </div>
          </div>
        </div>
      </section>

      <main className="relative mx-auto w-full max-w-7xl flex-1 px-4 pb-12 pt-16 sm:px-6 lg:px-8">
        {/* Interactive Entry Cards + Live Now Streaming + Role Previewer */}
        <LandingInteractive previewVideos={previewVideos.slice(0, 6)} />

        {/* Platform Feature Highlights Strip */}
        <section className="mt-24 grid gap-5 sm:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: "Role-Locked Security",
              desc: "Multi-layer RBAC across edge middleware, APIs, and PostgreSQL.",
              iconStyle:
                "border-blue-400/35 bg-blue-500/15 text-blue-300 group-hover:shadow-[0_0_24px_rgba(59,130,246,0.35)]",
              borderHover: "hover:border-blue-500/40",
            },
            {
              icon: Clapperboard,
              title: "Private Blob Delivery",
              desc: "Creators upload straight to private Upstash Blob served via signed URLs.",
              iconStyle:
                "border-violet-400/35 bg-violet-500/15 text-violet-300 group-hover:shadow-[0_0_24px_rgba(124,58,237,0.35)]",
              borderHover: "hover:border-violet-500/40",
            },
            {
              icon: Compass,
              title: "Scroll-Snap Watch Feed",
              desc: "Jump from one premiere to the next with zero friction and Ambilight glow.",
              iconStyle:
                "border-cyan-400/35 bg-cyan-500/15 text-cyan-300 group-hover:shadow-[0_0_24px_rgba(6,182,212,0.35)]",
              borderHover: "hover:border-cyan-500/40",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <SpotlightCard
                key={item.title}
                className={`group rounded-2xl border border-white/[0.08] bg-[#14171C]/80 p-6 transition-all duration-300 hover:-translate-y-1 ${item.borderHover}`}
              >
                <div className="relative z-10 flex items-start gap-4">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-all duration-300 group-hover:scale-105 ${item.iconStyle}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold tracking-tight text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400 group-hover:text-slate-300">
                      {item.desc}
                    </p>
                  </div>
                </div>
              </SpotlightCard>
            );
          })}
        </section>

        {/* Clean Netflix / Apple TV+ Style Tier Comparison Cards */}
        <section className="relative mx-auto mt-28 max-w-5xl">
          <div className="mb-10 text-center">
            <div
              aria-hidden="true"
              className="mx-auto mb-10 h-px max-w-md bg-gradient-to-r from-transparent via-white/15 to-transparent"
            />
            <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Compare{" "}
              <span className="bg-gradient-to-r from-sky-300 via-blue-400 to-violet-400 bg-clip-text text-transparent">
                Access Levels
              </span>
            </h2>
            <p className="mx-auto mt-2.5 max-w-lg text-sm text-slate-400">
              One unified platform with role-locked authorization across every
              route and API.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                name: "Creator",
                subtitle: "Full studio & publishing",
                accent: "blue" as const,
                cta: "Join as Creator",
                href: "/sign-up?role=creator",
                ring: "ring-blue-500/35 hover:ring-blue-400/60",
                dot: "bg-blue-400",
                titleColor: "text-blue-300",
                btnHover:
                  "hover:bg-gradient-to-r hover:from-blue-500 hover:to-sky-500 hover:shadow-[0_0_24px_rgba(59,130,246,0.5)]",
                features: MATRIX_GROUPS.flatMap((g) =>
                  g.rows.map((r) => ({ label: r.capability, included: r.creator }))
                ),
              },
              {
                name: "Audience",
                subtitle: "Free member account",
                accent: "violet" as const,
                cta: "Join Free",
                href: "/sign-up?role=audience",
                ring: "ring-white/[0.1] hover:ring-violet-400/50",
                dot: "bg-violet-400",
                titleColor: "text-violet-300",
                btnHover:
                  "hover:bg-gradient-to-r hover:from-indigo-500 hover:to-violet-400 hover:shadow-[0_0_24px_rgba(124,58,237,0.5)]",
                features: MATRIX_GROUPS.flatMap((g) =>
                  g.rows.map((r) => ({ label: r.capability, included: r.audience }))
                ),
              },
              {
                name: "Guest",
                subtitle: "Instant preview, no sign-up",
                accent: "cyan" as const,
                cta: "Browse Catalog",
                href: "/browse",
                ring: "ring-white/[0.1] hover:ring-cyan-400/50",
                dot: "bg-cyan-400",
                titleColor: "text-cyan-300",
                btnHover:
                  "hover:bg-gradient-to-r hover:from-cyan-500 hover:to-teal-400 hover:shadow-[0_0_24px_rgba(6,182,212,0.5)]",
                features: MATRIX_GROUPS.flatMap((g) =>
                  g.rows.map((r) => ({ label: r.capability, included: r.guest }))
                ),
              },
            ].map((tier) => (
              <div
                key={tier.name}
                className={`flex flex-col rounded-3xl bg-[#111419]/90 p-6 ring-1 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 ${tier.ring}`}
              >
                <div className="border-b border-white/[0.07] pb-5">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${tier.dot}`} />
                    <h3 className={`text-lg font-bold ${tier.titleColor}`}>
                      {tier.name}
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{tier.subtitle}</p>
                </div>

                <ul className="flex-1 space-y-3 py-5">
                  {tier.features.map((feat) => (
                    <li
                      key={feat.label}
                      className={`flex items-start gap-2.5 text-xs leading-relaxed ${
                        feat.included ? "text-slate-200" : "text-slate-600"
                      }`}
                    >
                      <span className="mt-0.5 shrink-0">
                        {feat.included ? (
                          <MatrixCell allowed tone={tier.accent} />
                        ) : (
                          <Minus className="h-4 w-4 text-slate-700" />
                        )}
                      </span>
                      <span className={!feat.included ? "line-through decoration-slate-700/80" : ""}>
                        {feat.label}
                      </span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={tier.href}
                  className={`mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-white/[0.08] text-xs font-semibold text-white ring-1 ring-inset ring-white/15 transition-all duration-300 ${tier.btnHover}`}
                >
                  {tier.cta}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>

          <p className="mt-5 text-center text-xs text-slate-500">
            Account roles are locked once assigned during onboarding to prevent privilege escalation.
          </p>
        </section>
      </main>

      <Footer />
    </div>
  );
}

function MatrixCell({
  allowed,
  tone,
}: {
  allowed: boolean;
  tone: "blue" | "violet" | "cyan";
}) {
  if (allowed) {
    const toneClass =
      tone === "blue"
        ? "bg-blue-500/20 text-blue-300 ring-1 ring-blue-400/30"
        : tone === "violet"
        ? "bg-violet-500/20 text-violet-300 ring-1 ring-violet-400/30"
        : "bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-400/30";
    return (
      <span
        className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${toneClass}`}
        aria-label="Included"
      >
        <Check className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.04] text-slate-600"
      aria-label="Not included"
    >
      <Minus className="h-3.5 w-3.5" />
    </span>
  );
}
