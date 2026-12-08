import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * İyimser kontrol: oturum cookie'si yoksa korumalı sayfalardan girişe yönlendirir.
 * Asıl kimlik ve yetki doğrulaması sunucu tarafında (layout'lar, server action'lar, servisler) yapılır.
 */
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*"],
};
