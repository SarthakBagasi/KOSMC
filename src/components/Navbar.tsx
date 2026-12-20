"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Show, SignOutButton, UserButton, useClerk } from "@clerk/nextjs";
import {
  Bookmark,
  ChevronDown,
  Clapperboard,
  Compass,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Shield,
  User as UserIcon,
  X,
} from "lucide-react";
import type { CategoryDTO, UserRole } from "@/types";
import { cn, getInitials } from "@/lib/utils";
import { KosmcLogo } from "./KosmcLogo";

interface NavbarProps {
  user: {
    id: string;
    fullName: string;
    role: UserRole;
    avatarUrl: string | null;
  } | null;
  categories?: CategoryDTO[];
  clerkEnabled: boolean;
}

function NavbarSearchForm({
  className,
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const urlQuery = pathname === "/browse" ? searchParams.get("q") ?? "" : "";
  const urlCategory =
    pathname === "/browse" ? searchParams.get("category") ?? "" : "";
  const [value, setValue] = useState(urlQuery);
  const [focused, setFocused] = useState(false);
  const skipNextDebounceRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Global keyboard shortcut: Cmd/Ctrl + K or "/" focuses search, Esc blurs
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      } else if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(
          (document.activeElement as HTMLElement | null)?.tagName ?? ""
        )
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === "Escape" && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  useEffect(() => {
    if (pathname === "/browse" && value !== urlQuery) {
      skipNextDebounceRef.current = true;
      setValue(urlQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQuery, pathname]);

  useEffect(() => {
    if (pathname !== "/browse") return;
    if (skipNextDebounceRef.current) {
      skipNextDebounceRef.current = false;
      return;
    }
    if (value.trim() === urlQuery.trim()) return;

    const timer = setTimeout(() => {
      const trimmed = value.trim();
      const params = new URLSearchParams();
      if (trimmed) params.set("q", trimmed);
      if (urlCategory && urlCategory !== "all") {
        params.set("category", urlCategory);
      }
      const qs = params.toString();
      router.replace(qs ? `/browse?${qs}` : "/browse", { scroll: false });
    }, 280);

    return () => clearTimeout(timer);
  }, [value, pathname, urlQuery, urlCategory, router]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = value.trim();
    const params = new URLSearchParams();
    if (trimmed) params.set("q", trimmed);
    if (pathname === "/browse" && urlCategory && urlCategory !== "all") {
      params.set("category", urlCategory);
    }
    const qs = params.toString();
    const target = qs ? `/browse?${qs}` : "/browse";
    if (pathname === "/browse") {
      router.replace(target, { scroll: false });
    } else {
      router.push(target);
    }
    onNavigate?.();
  }

  function handleClear() {
    setValue("");
    if (pathname === "/browse") {
      skipNextDebounceRef.current = true;
      const params = new URLSearchParams();
      if (urlCategory && urlCategory !== "all") {
        params.set("category", urlCategory);
      }
      const qs = params.toString();
      router.replace(qs ? `/browse?${qs}` : "/browse", { scroll: false });
    }
    inputRef.current?.focus();
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      className={cn(
        "relative transition-all duration-300",
        focused ? "scale-[1.01]" : "scale-100",
        className
      )}
    >
      <Search
        className={cn(
          "pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 transition-colors",
          focused ? "text-blue-400" : "text-slate-500"
        )}
      />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search films, directors, genres..."
        aria-label="Search videos"
        className="w-full rounded-full bg-white/[0.06] py-2 pl-10 pr-16 text-sm text-white placeholder:text-slate-400/80 transition-all duration-200 hover:bg-white/[0.1] focus:bg-white/[0.12] focus:outline-none focus:ring-1 focus:ring-blue-400/50"
      />
      {value ? (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : (
        <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 items-center rounded-md border border-white/[0.09] bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-medium text-slate-400 lg:inline-flex">
          Ctrl K
        </kbd>
      )}
    </form>
  );
}

function BrowseDropdown({
  categories,
  active,
}: {
  categories: CategoryDTO[];
  active: boolean;
}) {
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchParams = useSearchParams();
  const activeCategory = searchParams.get("category") ?? "all";

  function handleOpen() {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    setOpen(true);
  }

  function handleCloseDelayed() {
    closeTimerRef.current = setTimeout(() => setOpen(false), 140);
  }

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  return (
    <div
      className="relative"
      onMouseEnter={handleOpen}
      onMouseLeave={handleCloseDelayed}
    >
      <div
        className={cn(
          "flex items-center rounded-full transition-all duration-200",
          active || open
            ? "bg-white/[0.11] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
            : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
        )}
      >
        <Link
          href="/browse"
          onClick={() => setOpen(false)}
          className="flex items-center gap-1.5 py-1.5 pl-3.5 pr-1 text-[13px] font-medium"
        >
          <Compass className="h-3.5 w-3.5" />
          Browse
        </Link>
        {categories.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-label="Toggle categories menu"
            className="flex items-center py-1.5 pl-0.5 pr-3 text-slate-400 hover:text-white"
          >
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-200",
                open && "rotate-180 text-blue-300"
              )}
            />
          </button>
        )}
      </div>

      {/* Sliding Categories Panel */}
      {categories.length > 0 && (
        <div
          className={cn(
            "absolute left-0 top-full z-50 pt-2.5 transition-all duration-200 ease-out",
            open
              ? "pointer-events-auto translate-y-0 opacity-100"
              : "pointer-events-none -translate-y-2 opacity-0"
          )}
        >
          <div className="w-64 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#14171C]/95 p-2 shadow-[0_24px_60px_rgba(0,0,0,0.75)] backdrop-blur-2xl">
            <p className="px-3 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
              Browse by Genre
            </p>
            <Link
              href="/browse"
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-all",
                active && activeCategory === "all"
                  ? "bg-blue-500/20 text-blue-200"
                  : "text-slate-200 hover:bg-white/[0.06] hover:text-white"
              )}
            >
              <span>All Categories</span>
              {active && activeCategory === "all" && (
                <span className="h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_#60a5fa]" />
              )}
            </Link>
            <div className="my-1 border-t border-white/[0.06]" />
            <div className="flex flex-col gap-0.5">
              {categories.map((cat) => {
                const isSelected = active && activeCategory === cat.slug;
                return (
                  <Link
                    key={cat.id}
                    href={`/browse?category=${encodeURIComponent(cat.slug)}`}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-xl px-3 py-2 text-sm transition-all",
                      isSelected
                        ? "bg-blue-500/20 font-medium text-blue-200"
                        : "text-slate-300 hover:translate-x-0.5 hover:bg-white/[0.06] hover:text-white"
                    )}
                  >
                    <span className="truncate">{cat.name}</span>
                    {isSelected && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400 shadow-[0_0_8px_#60a5fa]" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AccountMenu({
  user,
  clerkEnabled,
}: {
  user: NonNullable<NavbarProps["user"]>;
  clerkEnabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account menu for ${user.fullName}`}
        title={user.fullName}
        className={cn(
          "flex h-9 w-9 items-center justify-center overflow-hidden rounded-full transition-all duration-200 focus:outline-none",
          open
            ? "ring-2 ring-blue-400/70 ring-offset-2 ring-offset-[#0B0D10]"
            : "ring-1 ring-white/15 hover:scale-105 hover:ring-white/35"
        )}
      >
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={user.avatarUrl}
            alt={user.fullName}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-semibold text-white">
            {getInitials(user.fullName)}
          </span>
        )}
      </button>

      {/* Unified Glass Account Dropdown */}
      <div
        role="menu"
        className={cn(
          "absolute right-0 top-full z-50 pt-2.5 transition-all duration-200 ease-out",
          open
            ? "pointer-events-auto translate-y-0 opacity-100"
            : "pointer-events-none -translate-y-2 opacity-0"
        )}
      >
        <div className="w-64 overflow-hidden rounded-2xl border border-white/[0.12] bg-[#14171C]/95 shadow-[0_24px_70px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
          {/* Header */}
          <div className="flex items-center gap-3 border-b border-white/[0.07] bg-white/[0.02] px-4 py-3.5">
            {user.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="h-10 w-10 rounded-xl object-cover ring-1 ring-white/15"
              />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/30 via-indigo-500/20 to-[#0B0D10] text-sm font-bold text-blue-200 ring-1 ring-blue-400/35">
                {getInitials(user.fullName)}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {user.fullName}
              </p>
              <span
                className={cn(
                  "mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                  user.role === "creator"
                    ? "bg-blue-500/20 text-blue-300"
                    : "bg-emerald-500/15 text-emerald-300"
                )}
              >
                <Shield className="h-2.5 w-2.5" />
                {user.role} Pass
              </span>
            </div>
          </div>

          {/* Menu Actions */}
          <div className="p-1.5">
            <Link
              href="/profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-200 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              <UserIcon className="h-4 w-4 text-slate-400" />
              Profile & Bio
            </Link>
            <Link
              href="/watchlist"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-200 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              <Bookmark className="h-4 w-4 text-slate-400" />
              My Watchlist
            </Link>

            {user.role === "creator" && (
              <>
                <div className="my-1 border-t border-white/[0.06]" />
                <Link
                  href="/creator"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-blue-200 transition-colors hover:bg-blue-500/15 hover:text-white"
                >
                  <Clapperboard className="h-4 w-4 text-blue-400" />
                  Creator Studio
                </Link>
                <Link
                  href="/creator/videos/new"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-slate-200 transition-colors hover:bg-white/[0.07] hover:text-white"
                >
                  <Plus className="h-4 w-4 text-blue-400" />
                  Upload New Video
                </Link>
              </>
            )}

            {clerkEnabled && (
              <>
                <div className="my-1 border-t border-white/[0.06]" />
                <ClerkSecurityButton onDone={() => setOpen(false)} />
                <SignOutButton redirectUrl="/">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-red-300 transition-colors hover:bg-red-500/15 hover:text-red-200"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </SignOutButton>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ClerkSecurityButton({ onDone }: { onDone: () => void }) {
  const { openUserProfile } = useClerk();
  return (
    <button
      type="button"
      onClick={() => {
        onDone();
        openUserProfile();
      }}
      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:bg-white/[0.07] hover:text-white"
    >
      <Settings className="h-4 w-4 text-slate-400" />
      Account & Security
    </button>
  );
}

export function Navbar({ user, categories = [], clerkEnabled }: NavbarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileCatsOpen, setMobileCatsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const browseActive =
    pathname === "/browse" || pathname.startsWith("/browse/");
  const watchlistActive =
    pathname === "/watchlist" || pathname.startsWith("/watchlist/");
  const studioActive =
    pathname === "/creator" || pathname.startsWith("/creator/");

  return (
    <header className="sticky top-0 z-40 w-full px-3 pt-2.5 sm:px-6 lg:px-8">
      <div
        className={cn(
          "mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 rounded-2xl px-4 backdrop-blur-2xl backdrop-saturate-150 transition-all duration-300 sm:px-5",
          scrolled
            ? "bg-[#0B0D10]/72 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_16px_48px_rgba(0,0,0,0.6)] ring-1 ring-white/[0.12]"
            : "bg-[#0B0D10]/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_8px_32px_rgba(0,0,0,0.35)] ring-1 ring-white/[0.08]"
        )}
      >
        {/* Left: Brand + Borderless Glass Nav Links */}
        <div className="flex shrink-0 items-center gap-5 lg:gap-7">
          <Link href="/" className="group flex items-center transition-opacity hover:opacity-90">
            <KosmcLogo />
          </Link>

          {/* Desktop Navigation Links — sit directly on frosted glass */}
          <nav
            className="hidden items-center gap-1 md:flex"
            aria-label="Main"
          >
            <Suspense
              fallback={
                <Link
                  href="/browse"
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all",
                    browseActive
                      ? "bg-white/[0.11] text-white"
                      : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                  )}
                >
                  <Compass className="h-3.5 w-3.5" />
                  Browse
                </Link>
              }
            >
              <BrowseDropdown categories={categories} active={browseActive} />
            </Suspense>

            {user && (
              <Link
                href="/watchlist"
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all duration-200",
                  watchlistActive
                    ? "bg-white/[0.11] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                    : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                )}
              >
                <Bookmark className="h-3.5 w-3.5" />
                Watchlist
              </Link>
            )}

            {user?.role === "creator" && (
              <Link
                href="/creator"
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all duration-200",
                  studioActive
                    ? "bg-white/[0.11] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                    : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                )}
              >
                <Clapperboard className="h-3.5 w-3.5 text-blue-400" />
                Studio
              </Link>
            )}
          </nav>
        </div>

        {/* Center: Clean Breathable Search Bar */}
        <div className="hidden flex-1 justify-center md:flex md:max-w-md lg:max-w-lg">
          <Suspense
            fallback={
              <div className="h-9 w-full rounded-full border border-white/[0.08] bg-white/[0.04]" />
            }
          >
            <NavbarSearchForm className="w-full" />
          </Suspense>
        </div>

        {/* Right: Single Unified Interactive Account Control */}
        <div className="hidden shrink-0 items-center gap-2.5 md:flex">
          {user ? (
            <AccountMenu user={user} clerkEnabled={clerkEnabled} />
          ) : clerkEnabled ? (
            <>
              <Show when="signed-out">
                <Link
                  href="/sign-in"
                  className="rounded-full px-4 py-1.5 text-[13px] font-medium text-slate-300 transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  Sign in
                </Link>
                <Link
                  href="/sign-up"
                  className="rounded-full bg-blue-500 px-4 py-1.5 text-[13px] font-semibold text-white shadow-[0_0_24px_rgba(59,130,246,0.35)] transition-all hover:bg-blue-600"
                >
                  Get Started
                </Link>
              </Show>
              <Show when="signed-in">
                <Link
                  href="/onboarding"
                  className="rounded-full border border-blue-400/40 bg-blue-500/15 px-3.5 py-1.5 text-xs font-semibold text-blue-200 transition-colors hover:bg-blue-500/25"
                >
                  Complete Setup
                </Link>
                <UserButton
                  appearance={{
                    elements: {
                      avatarBox:
                        "h-8 w-8 ring-1 ring-white/15 hover:ring-blue-500/50 transition",
                    },
                  }}
                />
              </Show>
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="rounded-full px-4 py-1.5 text-[13px] font-medium text-slate-300 transition-colors hover:text-white"
              >
                Sign in
              </Link>
              <Link
                href="/sign-up"
                className="rounded-full bg-blue-500 px-4 py-1.5 text-[13px] font-semibold text-white"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-slate-300 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="mx-auto mt-2 max-w-7xl rounded-2xl bg-[#0B0D10]/85 px-4 pb-5 pt-3 shadow-[0_20px_50px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.1] backdrop-blur-2xl md:hidden">
          <div className="mb-3">
            <Suspense
              fallback={
                <div className="h-10 w-full rounded-full border border-white/[0.08] bg-[#14171C]" />
              }
            >
              <NavbarSearchForm
                className="w-full"
                onNavigate={() => setMobileOpen(false)}
              />
            </Suspense>
          </div>

          <nav className="flex flex-col gap-1">
            <div>
              <div
                className={cn(
                  "flex items-center justify-between rounded-xl transition-colors",
                  browseActive
                    ? "bg-blue-500/15 text-blue-300"
                    : "text-slate-300 hover:bg-white/[0.05]"
                )}
              >
                <Link
                  href="/browse"
                  onClick={() => setMobileOpen(false)}
                  className="flex flex-1 items-center gap-3 px-3 py-2.5 text-sm font-medium"
                >
                  <Compass className="h-4 w-4" />
                  Browse
                </Link>
                {categories.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMobileCatsOpen((prev) => !prev)}
                    aria-label="Toggle mobile categories"
                    className="px-3 py-2.5 text-slate-400"
                  >
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 transition-transform duration-200",
                        mobileCatsOpen && "rotate-180"
                      )}
                    />
                  </button>
                )}
              </div>

              {mobileCatsOpen && categories.length > 0 && (
                <div className="ml-6 mt-1 flex flex-col gap-0.5 border-l border-white/[0.08] pl-3">
                  <Link
                    href="/browse"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.05] hover:text-white"
                  >
                    All Categories
                  </Link>
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      href={`/browse?category=${encodeURIComponent(cat.slug)}`}
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg px-2.5 py-2 text-xs text-slate-400 hover:bg-white/[0.05] hover:text-white"
                    >
                      {cat.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {user && (
              <>
                <Link
                  href="/watchlist"
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                    watchlistActive
                      ? "bg-blue-500/15 text-blue-300"
                      : "text-slate-300 hover:bg-white/[0.05]"
                  )}
                >
                  <Bookmark className="h-4 w-4" />
                  Watchlist
                </Link>
                {user.role === "creator" && (
                  <Link
                    href="/creator"
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      studioActive
                        ? "bg-blue-500/15 text-blue-300"
                        : "text-slate-300 hover:bg-white/[0.05]"
                    )}
                  >
                    <Clapperboard className="h-4 w-4" />
                    Creator Studio
                  </Link>
                )}
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/[0.05]"
                >
                  <UserIcon className="h-4 w-4" />
                  Profile & Bio
                </Link>
              </>
            )}
          </nav>

          <div className="mt-4 border-t border-white/[0.06] pt-4">
            {user ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-xs font-bold text-white">
                    {getInitials(user.fullName)}
                  </span>
                  <div className="leading-tight">
                    <p className="text-sm font-semibold text-white">
                      {user.fullName}
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-400">
                      {user.role} Pass
                    </p>
                  </div>
                </div>
                {clerkEnabled && (
                  <SignOutButton redirectUrl="/">
                    <button
                      type="button"
                      className="rounded-xl border border-white/[0.1] px-3 py-1.5 text-xs font-medium text-red-300 hover:border-red-500/40 hover:bg-red-500/10"
                    >
                      Sign out
                    </button>
                  </SignOutButton>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  href="/sign-in"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-white/[0.1] px-4 py-2.5 text-center text-sm font-medium text-slate-200"
                >
                  Sign in
                </Link>
                <Link
                  href="/sign-up"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-blue-500 px-4 py-2.5 text-center text-sm font-semibold text-white"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
