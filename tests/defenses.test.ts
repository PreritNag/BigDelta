import { NextRequest } from "next/server";
import { existsSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { middleware } from "../src/middleware";

process.env.DATABASE_PATH = "data/defenses-" + crypto.randomUUID() + ".db";
const { request, enabled } = await import("../src/runtime");
const { database, path, rows, sql } = await import("../src/db");
const createdOnImport = existsSync(path);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("leaves the DB unopened on import and shares initialization", async () => {
  expect(createdOnImport).toBe(false);
  const [first, second] = await Promise.all([database(), database()]);
  expect(first).toBe(second);
  expect(existsSync(path)).toBe(true);
});

it("refuses ambiguous authentication settings and weak passwords", () => {
  const req = new NextRequest("http://localhost/", {
    headers: { host: "localhost" },
  });
  vi.stubEnv("WORKSPACE_PASSWORD", "");
  for (const flag of ["True", "required", "1", " "]) {
    vi.stubEnv("REQUIRE_AUTH", flag);
    expect(middleware(req).status).toBe(503);
  }
  vi.stubEnv("REQUIRE_AUTH", "false");
  expect(middleware(req).status).toBe(200);
  vi.stubEnv("WORKSPACE_PASSWORD", "short");
  expect(middleware(req).status).toBe(503);
  vi.stubEnv("WORKSPACE_PASSWORD", crypto.randomUUID());
  expect(middleware(req).status).toBe(401);
});

it.each(["PRODUCK_LIVE_MODE", "LLM_LIVE"])(
  "requires authentication even on loopback for %s",
  (flag) => {
    vi.stubEnv("WORKSPACE_PASSWORD", "");
    vi.stubEnv("REQUIRE_AUTH", "false");
    vi.stubEnv(flag, "true");
    expect(
      middleware(
        new NextRequest("http://localhost/", {
          headers: { host: "localhost" },
        }),
      ).status,
    ).toBe(503);
  },
);
it("redacts cached text before encoding and rechecks grants on cache hits", async () => {
  const secret = 'test-"password"-only';
  vi.stubEnv("WORKSPACE_PASSWORD", secret);
  vi.stubEnv("PRODUCK_TRANSPORT", "REST");
  vi.stubEnv("PRODUCK_LIVE_MODE", "true");
  vi.stubEnv("PRODUCK_API_KEY", "test-only");
  vi.stubEnv("PRODUCK_MAX_CHARGE", "1");
  vi.stubEnv("PRODUCK_CONFIRMED_BALANCE", "500");
  vi.stubEnv(
    "PRODUCK_APPROVED_REQUESTS",
    JSON.stringify([
      {
        transport: "REST",
        service: "Produck",
        operation: "services",
        payload: {},
        max: 1,
      },
    ]),
  );
  const mock = vi.fn(async () =>
    Response.json({
      connect_url: "private",
      nested: { access_token: "sensitive", note: "value " + secret },
    }),
  );
  vi.stubGlobal("fetch", mock);
  const read = () =>
    request(
      crypto.randomUUID(),
      "services",
      {},
      () => {},
      async () => {},
    );
  expect(await read()).toEqual({ nested: { note: "value [hidden]" } });
  expect(await read()).toEqual({ nested: { note: "value [hidden]" } });
  expect(
    await rows(sql`select status from provider_executions order by id`),
  ).toEqual([{ status: "success" }, { status: "cached" }]);
  vi.stubEnv("PRODUCK_APPROVED_REQUESTS", "[]");
  await expect(read()).rejects.toThrow(/approval/);
  vi.stubEnv("PRODUCK_TRANSPORT", "MCP");
  await expect(read()).rejects.toThrow(/mapping/);
  vi.stubEnv("PRODUCK_TRANSPORT", "unknown");
  await expect(read()).rejects.toThrow(/transport/);
  expect(mock).toHaveBeenCalledTimes(1);
  expect(enabled()).toBe(false);
});
