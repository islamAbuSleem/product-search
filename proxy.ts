import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { reportClerkKeyMode } from "@/lib/env";

// Server startup guard: logs (never crashes) when test keys reach production.
reportClerkKeyMode();

const isProtectedRoute = createRouteMatcher(["/my-searching(.*)", "/analytics(.*)"]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/:path*",
  ],
};
