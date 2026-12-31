// Simulated authorization. Test the actual guard separately in approval.test.ts.
vi.mock("../src/integrations/produck/approval", () => ({ preflight: vi.fn() }));
import { it, expect, vi, afterEach } from "vitest";
import {
  catalogSummary,
  publishedCatalog,
} from "../src/integrations/produck/catalog";
it("loads the public shortlist without account access", () => {
  expect(publishedCatalog.total).toBe(55);
  expect(publishedCatalog.candidates.map((p) => p.providerId)).toEqual([
    "exa",
    "firecrawl",
    "tavily",
  ]);
});
it("reports only approved catalog names and counts", () => {
  expect(
    catalogSummary({
      services: [
        { providerId: "exa", secret: "fake secret" },
        { name: "Firecrawl" },
        { description: "tavily" },
      ],
    }),
  ).toEqual({ catalogEntries: 3, matchedProviders: ["exa", "firecrawl"] });
  expect(
    JSON.stringify(catalogSummary({ privateField: "untrusted response" })),
  ).not.toContain("untrusted response");
});
process.env.DATABASE_PATH = "data/bindings-" + crypto.randomUUID() + ".db";
const { discover } = await import("../src/runtime");
const { digest } = await import("../src/documents");
const { makeFact, compare, extractFacts } = await import("../src/analysis");
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("mock only: ranks services, rejects schema changes, selects alternative and caches", async () => {
  const schema = { properties: { keywords: { type: "string" } } };
  const route = {
    task: "search",
    schemaHash: digest(JSON.stringify(schema)),
    input: "keywords",
  };
  vi.stubEnv("PRODUCK_APPROVED_REQUESTS", "[]");
  vi.stubEnv("PRODUCK_LIVE_MODE", "true");
  vi.stubEnv("PRODUCK_API_KEY", "fake");
  vi.stubEnv("PRODUCK_MAX_CHARGE", "25");
  vi.stubEnv("PRODUCK_CONFIRMED_BALANCE", "500");
  vi.stubEnv(
    "PRODUCK_BINDINGS",
    JSON.stringify({
      argsKey: "mock_params",
      routes: [
        { ...route, id: "alt", service: "Exa" },
        { ...route, id: "top", service: "Tavily" },
      ],
    }),
  );
  const mock = vi.fn(async (url: string, init: RequestInit) =>
    Response.json(
      url.endsWith("/search")
        ? JSON.parse(String(init.body)).provider
          ? {
              candidates: [
                {
                  routeId:
                    JSON.parse(String(init.body)).provider === "tavily"
                      ? "top"
                      : "alt",
                },
              ],
            }
          : { providers: [{ providerId: "tavily" }, { providerId: "exa" }] }
        : url.endsWith("/top")
          ? {}
          : url.endsWith("/alt")
            ? schema
            : {
                links: [
                  "https://www.mea.gov.in/test.pdf",
                  "http://localhost/a.pdf",
                ],
              },
    ),
  );
  vi.stubGlobal("fetch", mock);
  for (let i = 0; i < 2; i++)
    expect(
      await discover(
        "example",
        "target",
        "",
        () => {},
        async () => {},
      ),
    ).toEqual(["https://www.mea.gov.in/test.pdf"]);
  expect(mock).toHaveBeenCalledTimes(6);
  const bodies = mock.mock.calls.flatMap(([, init]) =>
    init.body ? [JSON.parse(String(init.body))] : [],
  );
  expect(bodies).toEqual([
    { query: "target" },
    { query: "target", provider: "tavily" },
    { query: "target", provider: "exa" },
    { route_id: "alt", mock_params: { keywords: "target" } },
  ]);
});
it("mock only: one reviewed provider skips ranking and rejects an ID found only in prose", async () => {
  vi.stubEnv("PRODUCK_APPROVED_REQUESTS", "[]");
  vi.stubEnv("PRODUCK_LIVE_MODE", "true");
  vi.stubEnv("PRODUCK_API_KEY", "unscoped-test");
  vi.stubEnv("PRODUCK_MAX_CHARGE", "10");
  vi.stubEnv("PRODUCK_CONFIRMED_BALANCE", "500");
  vi.stubEnv(
    "PRODUCK_BINDINGS",
    JSON.stringify({
      routes: [
        {
          id: "mock-route",
          service: "Firecrawl",
          task: "links",
          input: "url",
          schemaHash: "a".repeat(64),
          argsKey: "mock_params",
        },
      ],
    }),
  );
  const mock = vi.fn(async (_url: string, init: RequestInit) => {
    expect(JSON.parse(String(init.body))).toEqual({
      query: "attachments",
      provider: "firecrawl",
    });
    return Response.json({
      candidates: [{ routeId: "unreviewed", description: "mock-route" }],
    });
  });
  vi.stubGlobal("fetch", mock);
  const log = vi.fn(async () => {});
  expect(
    await discover(
      "test",
      "attachments",
      "https://www.mea.gov.in/page",
      () => {},
      log,
    ),
  ).toEqual([]);
  expect(mock).toHaveBeenCalledTimes(1);
  expect(log).toHaveBeenCalledWith("No matching reviewed route", "firecrawl");
});
it("compares unseen labelled official terms and rejects invented quotes", () => {
  const source = {
    id: "new",
    project: "p",
    source: "https://www.mea.gov.in/test.pdf",
    hash: "example",
    version: "Original tender",
    issuer: "",
    published: "",
    retrieved: 0,
    authority: "Official",
    quality: "Extracted",
    pages: ["NEW-2026; EMD: INR 2500; Technical scope: 25 use cases;"],
  };
  const revised = {
    ...source,
    id: "changed",
    version: "Amendment 1",
    pages: ["Amendment 1; NEW-2026; Technical scope: 18 use cases;"],
  };
  const first = extractFacts(source);
  const result = compare(
    [...first, ...extractFacts(revised)],
    [{ field: "scope", value: "25 use cases", revision: 1, done: 1 }],
    {},
    false,
  );
  expect(result.find((r) => r.field === "scope")).toMatchObject({
    kind: "Outdated company draft",
    effective: "18 use cases",
  });
  expect(result.find((r) => r.field === "emd")?.effective).toBe("INR 2500");
  expect(
    makeFact(source, "scope", "20 use cases", 1, "invented 20 use cases", 0)
      .status,
  ).toBe("Unverified");
});
