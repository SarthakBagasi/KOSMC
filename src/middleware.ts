import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { parseClerkMetadataRole } from "./lib/access";

const isCreatorRoute = createRouteMatcher(["/creator(.*)"]);
const isProtectedUserRoute = createRouteMatcher([
  "/watchlist(.*)",
  "/profile(.*)",
  "/onboarding(.*)",
]);

const hasValidClerkEnv = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
    process.env.CLERK_SECRET_KEY &&
    !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.includes("replace_me") &&
    !process.env.CLERK_SECRET_KEY.includes("replace_me")
);

const clerkHandler = clerkMiddleware(async (auth, req) => {
  const { userId, sessionClaims } = await auth();
  const pathname = req.nextUrl.pathname;

  // Protected user routes require an authenticated session
  if (isProtectedUserRoute(req)) {
    if (!userId) {
      const signInUrl = new URL("/sign-in", req.url);
      signInUrl.searchParams.set("redirect_url", req.nextUrl.pathname + req.nextUrl.search);
      return NextResponse.redirect(signInUrl);
    }
    return NextResponse.next();
  }

  // Creator studio routes require an authenticated user with role === 'creator'
  if (isCreatorRoute(req)) {
    if (!userId) {
      const signInUrl = new URL("/sign-in", req.url);
      signInUrl.searchParams.set("redirect_url", req.nextUrl.pathname + req.nextUrl.search);
      return NextResponse.redirect(signInUrl);
    }

    const role = parseClerkMetadataRole(
      (sessionClaims as { publicMetadata?: unknown } | null)?.publicMetadata ??
        (sessionClaims as { metadata?: unknown } | null)?.metadata
    );

    // If metadata isn't present in the session token yet, let the server component
    // verify the authoritative role in Neon PostgreSQL before denying/redirecting.
    if (role && role !== "creator") {
      const forbiddenUrl = new URL("/browse", req.url);
      forbiddenUrl.searchParams.set("error", "creator_only");
      return NextResponse.redirect(forbiddenUrl);
    }

    if (pathname.startsWith("/creator") && !role) {
      return NextResponse.next();
    }
  }

  return NextResponse.next();
});

export default function middleware(req: NextRequest, event: NextFetchEvent) {
  if (!hasValidClerkEnv) {
    if (isCreatorRoute(req) || isProtectedUserRoute(req)) {
      const signInUrl = new URL("/sign-in", req.url);
      signInUrl.searchParams.set("redirect_url", req.nextUrl.pathname + req.nextUrl.search);
      return NextResponse.redirect(signInUrl);
    }
    return NextResponse.next();
  }
  return clerkHandler(req, event);
}

export const config = {
  matcher: [
    // Skip Next.js internals and all static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
