import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isAdminRoute = createRouteMatcher(["/admin(.*)"]);
const isUserRoute = createRouteMatcher(["/dashboard(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  // Never intercept API routes in middleware; guards.ts handles API security
  if (req.nextUrl.pathname.startsWith("/api")) {
    return;
  }

  const { userId, sessionClaims, redirectToSignIn } = await auth();

  // If trying to access admin pages without being signed in, redirect to sign-in
  if (isAdminRoute(req) && !userId) {
    return redirectToSignIn({ returnBackUrl: req.url });
  }

  const role = sessionClaims?.metadata?.role;

  // If session token has admin role and user hits /dashboard, redirect to /admin/dashboard
  if (isUserRoute(req) && role === "admin") {
    return NextResponse.redirect(new URL("/admin/dashboard", req.url));
  }

  // If customer attempts to access admin pages, redirect them to customer dashboard
  if (isAdminRoute(req) && role && role !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
