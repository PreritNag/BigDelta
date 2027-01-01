import { NextResponse, type NextRequest } from "next/server";
export function middleware(req: NextRequest) {
  const password = process.env.WORKSPACE_PASSWORD;
  const publicDemo = process.env.PUBLIC_JUDGE_DEMO === "true";
  if (
    publicDemo &&
    (req.nextUrl.pathname === "/" || req.nextUrl.pathname === "/judge.html")
  ) {
    const destination = req.nextUrl.clone();
    destination.pathname = "/judge.html";
    return NextResponse.rewrite(destination);
  }
  const requireAuth = (process.env.REQUIRE_AUTH ?? "false")
    .trim()
    .toLowerCase();
  if (
    !["true", "false"].includes(requireAuth) ||
    ((process.env.VERCEL === "1" ||
      requireAuth === "true" ||
      process.env.PRODUCK_LIVE_MODE === "true" ||
      process.env.LLM_LIVE === "true") &&
      !password) ||
    (password && password.trim().length < 16)
  )
    return new Response(
      "Check REQUIRE_AUTH and configure a strong workspace password",
      {
        status: 503,
      },
    );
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
      headers: {
        "WWW-Authenticate": 'Basic realm="BidDelta", charset="UTF-8"',
        "Cache-Control": "no-store",
      },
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
  if (publicDemo && req.nextUrl.pathname === "/workspace") {
    const destination = req.nextUrl.clone();
    destination.pathname = "/";
    return NextResponse.rewrite(destination);
  }
  const page = ["/", "/workspace", "/report"].includes(req.nextUrl.pathname);
  const headers = new Headers(req.headers);
  let policy = "";
  if (page && process.env.NODE_ENV === "production") {
    const nonce = btoa(crypto.randomUUID());
    policy = [
      "default-src 'self'",
      "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; ");
    // Next reads the request policy to nonce the framework's inline scripts.
    headers.set("Content-Security-Policy", policy);
  }
  const res = policy
    ? NextResponse.next({ request: { headers } })
    : NextResponse.next();
  if (policy) res.headers.set("Content-Security-Policy", policy);
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  if (page) res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("X-Frame-Options", page ? "DENY" : "SAMEORIGIN");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
