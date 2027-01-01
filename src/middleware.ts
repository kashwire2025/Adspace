import { NextResponse, type NextRequest } from "next/server";

import {
  SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/auth/session-token";

const PROTECTED_PREFIXES = ["/dashboard", "/orders", "/campaigns", "/admin"];

function redirectToLogin(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

/**
 * Optimistic edge guard: rejects missing, malformed, unsigned, or expired
 * sessions with a proper 307 before rendering protected pages. The authoritative
 * check (status active + tokenVersion) still runs in the authenticated layout.
 */
export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const host = request.nextUrl.hostname.toLowerCase();
  if (host === "www.chiptrakk.com") {
    const canonicalUrl = request.nextUrl.clone();
    canonicalUrl.hostname = "chiptrakk.com";
    return NextResponse.redirect(canonicalUrl, 308);
  }
  if (host === "ctglobal.chiptrakk.com") {
    if (pathname === "/") {
      const ownerUrl = request.nextUrl.clone();
      ownerUrl.pathname = "/owner-login";
      return NextResponse.rewrite(ownerUrl);
    }
    if (pathname === "/login") {
      const ownerUrl = request.nextUrl.clone();
      ownerUrl.pathname = "/";
      return NextResponse.redirect(ownerUrl);
    }
  }
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  const secret = process.env.SESSION_SECRET?.trim();
  const token = request.cookies.get(SESSION_COOKIE)?.value;

  if (!secret || secret.length < 32 || !token) {
    return redirectToLogin(request);
  }

  const claims = await verifySessionToken(token, secret);
  if (!claims) {
    return redirectToLogin(request);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/login", "/dashboard/:path*", "/orders/:path*", "/campaigns/:path*", "/admin/:path*"],
};
