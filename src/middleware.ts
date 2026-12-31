import { NextResponse, type NextRequest } from "next/server";
export function middleware(req: NextRequest) {
  const password = process.env.WORKSPACE_PASSWORD;
  if (
    password &&
    req.headers.get("authorization") !== "Basic " + btoa("owner:" + password)
  )
    return new Response("Private workspace", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="BidDelta"' },
    });
  if (
    !password &&
    !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(
      req.headers.get("host") || "",
    )
  )
    return new Response("Configure WORKSPACE_PASSWORD for remote access", {
      status: 403,
    });
  const res = NextResponse.next();
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
