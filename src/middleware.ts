import { NextResponse, type NextRequest } from "next/server";
export function middleware(req: NextRequest) {
  const password = process.env.WORKSPACE_PASSWORD;
  if (
    process.env.REQUIRE_AUTH === "true" &&
    (!password || password.length < 16)
  )
    return new Response("Configure a strong workspace password", {
      status: 503,
    });
  if (
    password &&
    req.headers.get("authorization") !==
      "Basic " +
        btoa(
          Array.from(new TextEncoder().encode("owner:" + password), (b) =>
            String.fromCharCode(b),
          ).join(""),
        )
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
  if (
    !password &&
    req.headers.has("x-forwarded-for") &&
    !/^(?:::ffff:)?127\.0\.0\.1$|^::1$/.test(
      req.headers.get("x-forwarded-for")!,
    )
  )
    return new Response("Private loopback access only", { status: 403 });
  const res = NextResponse.next();
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  if (req.nextUrl.pathname === "/report")
    res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
