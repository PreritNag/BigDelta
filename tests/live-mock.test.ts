import { it, expect, vi, afterEach } from "vitest";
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
  vi.stubEnv("PRODUCK_LIVE_MODE", "true");
  vi.stubEnv("PRODUCK_API_KEY", "fake");
  vi.stubEnv("PRODUCK_MAX_CHARGE", "25");
  vi.stubEnv("PRODUCK_CONFIRMED_BALANCE", "500");
  vi.stubEnv(
    "PRODUCK_BINDINGS",
    JSON.stringify({
      queryKey: "mockQuery",
      routeKey: "mockId",
      argsKey: "mockParams",
      routes: [
        { ...route, id: "alt", service: "Exa" },
        { ...route, id: "top", service: "Tavily" },
      ],
    }),
  );
  const mock = vi.fn(async (url: string) =>
    Response.json(
      url.endsWith("/search")
        ? ["top", "alt"]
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
  expect(mock).toHaveBeenCalledTimes(4);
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
