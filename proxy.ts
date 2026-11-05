import {
  clerkClient,
  clerkMiddleware,
  createRouteMatcher,
} from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const isPublicRoute = createRouteMatcher([
  "/",
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/faq",
  "/contact",
  "/api/public(.*)",
]);

const isAdminRoute = createRouteMatcher(["/admin(.*)"]);

const isUserRoute = createRouteMatcher([
  "/dashboard(.*)",
  "/venue(.*)",
  "/bookings(.*)",
  "/my-bookings(.*)",
  "/payment(.*)",
  "/invoice(.*)",
  "/invoices(.*)",
  "/profile(.*)",
]);

type Role = "admin" | "user";

/**
 * Role comes from Clerk publicMetadata: { "role": "admin" }.
 * Fast path: session token claim `metadata` (see README-ROLES.md).
 * Fallback: if the claim is not configured yet, ask Clerk once per request.
 */
async function getRole(
  userId: string,
  sessionClaims: CustomJwtSessionClaims | null,
): Promise<Role> {
  const claimMetadata = sessionClaims?.metadata;

  if (claimMetadata !== undefined) {
    return claimMetadata.role === "admin" ? "admin" : "user";
  }

  const client = await clerkClient();
  const user = await client.users.getUser(userId);
  return user.publicMetadata?.role === "admin" ? "admin" : "user";
}

export default clerkMiddleware(async (auth, req) => {
  if (isPublicRoute(req)) return;

  const admin = isAdminRoute(req);
  const user = isUserRoute(req);

  if (!admin && !user) return; // public pages: /, /faq, /contact, /sign-in ...

  const { userId, sessionClaims, redirectToSignIn } = await auth();

  if (!userId) {
    return redirectToSignIn({ returnBackUrl: req.url });
  }

  const role = await getRole(userId, sessionClaims as CustomJwtSessionClaims);

  // normal user trying to open admin pages -> user dashboard
  if (admin && role !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  // admin trying to open user pages (incl. /dashboard after login) -> admin dashboard
  if (user && role === "admin") {
    return NextResponse.redirect(new URL("/admin/dashboard", req.url));
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
