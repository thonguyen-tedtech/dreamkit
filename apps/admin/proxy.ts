import { NextResponse, type NextRequest } from "next/server";
import { readSessionFromCookieValue, SESSION_COOKIE_KEY } from "@dreamkit/shared/lib/auth";

/**
 * Sends requests without an admin session cookie to /login before any admin
 * page renders. The cookie only mirrors the client session for routing; the
 * API still authorises every request with the JWT.
 */
export function proxy(request: NextRequest) {
  const user = readSessionFromCookieValue(request.cookies.get(SESSION_COOKIE_KEY)?.value);
  if (user?.role === "admin") {
    return NextResponse.next();
  }

  const { pathname, search } = request.nextUrl;
  const loginUrl = new URL("/login/", request.url);
  loginUrl.searchParams.set("next", `${pathname}${search}`);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  // Everything except the login and 2FA-reset pages, the API proxy, static assets and the
  // PWA files (the service worker and manifest must load without a session).
  matcher: [
    "/((?!login|reset-otp|api|_next/static|_next/image|images|favicon.ico|sw.js|manifest.webmanifest).*)",
  ],
};
