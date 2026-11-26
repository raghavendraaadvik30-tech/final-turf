import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { resolveUserRole } from "@/server/lib/guards";

const isAdminRoute = createRouteMatcher(["/admin(.*)"]);
const isUserRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/bookings(.*)",
  "/my-bookings(.*)",
  "/payment(.*)",
  "/invoices(.*)",
  "/profile(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  // Never intercept API routes in middleware; guards.ts handles API security
  if (req.nextUrl.pathname.startsWith("/api")) {
    return;
  }

  const { userId, sessionClaims, redirectToSignIn } = await auth();

  // Require authentication for both admin and customer routes
  if ((isAdminRoute(req) || isUserRoute(req)) && !userId) {
    return redirectToSignIn({ returnBackUrl: req.url });
  }

  if (!userId) return;

  const claimRole = sessionClaims?.metadata?.role;

  // Resolve role (uses session claim fast path; falls back to cached Clerk lookup only when claim is unset)
  const role = await resolveUserRole(userId, claimRole);

  // Admins hitting customer routes go to /admin/dashboard
  if (isUserRoute(req) && role === "admin") {
    return NextResponse.redirect(new URL("/admin/dashboard", req.url));
  }

  // Non-admins hitting admin routes go to /dashboard
  if (isAdminRoute(req) && role !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
