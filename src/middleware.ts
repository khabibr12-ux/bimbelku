import { NextResponse, type NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const session = request.cookies.get("bimbel_session")?.value;
  const path = request.nextUrl.pathname;
  const protectedPrefixes = ["/super-admin", "/admin", "/tentor", "/murid", "/orang-tua"];
  if (!session && protectedPrefixes.some(prefix => path.startsWith(prefix))) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", path);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/super-admin/:path*", "/admin/:path*", "/tentor/:path*", "/murid/:path*", "/orang-tua/:path*"],
};
