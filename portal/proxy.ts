import { NextResponse } from "next/server";
import { auth } from "@/auth";

// Runs on every portal request: redirects anonymous users and persists refreshed tokens.
export default auth((req) => {
  const isPublic = req.nextUrl.pathname === "/signin" || req.nextUrl.pathname === "/signin/start" || req.nextUrl.pathname.startsWith("/api/auth");
  if (!req.auth && !isPublic) {
    const url = new URL("/signin", req.nextUrl);
    url.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
});

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
