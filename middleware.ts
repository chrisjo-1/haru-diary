import { NextResponse } from "next/server";
import { auth } from "@/auth";

export default auth((req) => {
  const path = req.nextUrl.pathname;
  const open = path.startsWith("/login") || path.startsWith("/api/auth") || path === "/api/signup" || path === "/preview" ||
    path === "/forgot" || path === "/reset" || path === "/api/password/forgot" || path === "/api/password/reset";
  if (!req.auth && !open) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
    return NextResponse.redirect(new URL("/login", req.nextUrl.origin));
  }
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|sw.js|speech-keepalive.js|manifest.webmanifest|icon-.*\\.png|apple-icon.png).*)"],
};
