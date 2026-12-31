import { readFileSync } from "node:fs";
import { expect, it, vi, afterEach } from "vitest";

// Only the two network boundaries are fake. Keep the real approval, transport,
// ledger, PDF parser, investigation, and persistence code in this test.
vi.mock("../src/documents", async (original) => ({
  ...(await original<typeof import("../src/documents")>()),
  download: vi.fn(),
}));
process.env.DATABASE_PATH = "data/mcp-" + crypto.randomUUID() + "/test.db";
const { digest, download } = await import("../src/documents");
const { create, workspace } = await import("../src/store");
const { start, investigate } = await import("../src/agent");
const { enabled } = await import("../src/runtime");
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("simulates MCP search and attachment lookup through to a cited ICAR PDF, then distinguishes cache replay and missing approval", async () => {
  const tender = "2026_DARE_937190_1";
  const goal =
    tender + " ICAR official government PDF original tender and all corrigenda";
  const page = "https://circot.icar.gov.in/tenders";
  const pdf =
    "https://circot.icar.gov.in/sites/default/files/E_TENDER_No_52026_27.pdf?id=1";
  const schema = { properties: { q: { type: "string" } } };
  const routes = ["Tavily", "Firecrawl"].map((service, i) => ({
    id: "mock" + i,
    service,
    task: i ? "links" : "search",
    input: "q",
    argsKey: "mock",
    schemaHash: digest(JSON.stringify(schema)),
  }));
  const grants: object[] = [];
  function allow(
    operation: string,
    payload: object = {},
    service = "Produck MCP",
  ) {
    grants.push({ transport: "MCP", operation, service, payload, max: 1 });
  }
  allow("initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "BidDelta", version: "3.0" },
  });
  allow("notifications/initialized");
  allow("tools/list");
  allow("close");
  const programs: Record<string, { code: string }> = {};
  const replies = new Map<string, object>();
  function mockTool(
    service: string,
    op: string,
    payload: object,
    result: object,
  ) {
    const name = op === "call" ? "execute" : "search";
    const code = 'async () => sample({"step":' + replies.size + "})";
    programs[digest(JSON.stringify([op, payload]))] = { code };
    replies.set(code, result);
    allow("tools/call", { name, arguments: { code } }, service);
  }
  for (const [i, { service, id }] of routes.entries()) {
    const provider = service.toLowerCase();
    mockTool(
      provider,
      "search",
      { query: i ? goal + " attachments" : goal, provider },
      { candidates: [{ routeId: id }] },
    );
    mockTool(service, "route", { id }, schema);
    mockTool(
      service,
      "call",
      { route_id: id, mock: { q: i ? page : goal } },
      { links: [i ? pdf : page] },
    );
  }
  const inputSchema = {
    type: "object",
    properties: { code: { type: "string" } },
    required: ["code"],
  };
  const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe("https://agentic.tryproduck.com/mcp");
    if (init.method === "DELETE") return new Response(null, { status: 204 });
    const { method, id, params } = JSON.parse(String(init.body));
    if (!id) return new Response(null, { status: 202 });
    const result =
      method === "initialize"
        ? { protocolVersion: "2025-11-25", capabilities: { tools: {} } }
        : method === "tools/list"
          ? {
              tools: ["search", "execute"].map((name) => ({
                name,
                inputSchema,
              })),
            }
          : { structuredContent: replies.get(params.arguments.code) };
    return Response.json(
      { jsonrpc: "2.0", id, result },
      { headers: { "Mcp-Session-Id": "mock" } },
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  vi.mocked(download).mockResolvedValue(readFileSync("fixtures/circot.pdf"));
  for (const [key, value] of Object.entries({
    PRODUCK_LIVE_MODE: "true",
    PRODUCK_TRANSPORT: "MCP",
    PRODUCK_API_KEY: "fake",
    PRODUCK_MAX_CHARGE: "1",
    PRODUCK_CONFIRMED_BALANCE: "500",
    LLM_LIVE: "false",
    PRODUCK_MCP_PROGRAMS: JSON.stringify(programs),
    PRODUCK_REVIEWED_CODE_SHA256: [...replies.keys()]
      .map((code) => digest(code))
      .join(","),
    PRODUCK_BINDINGS: JSON.stringify({ routes }),
    PRODUCK_APPROVED_REQUESTS: "[]",
  }))
    vi.stubEnv(key, value);
  expect(enabled()).toBe(false);
  vi.stubEnv("PRODUCK_APPROVED_REQUESTS", JSON.stringify(grants));
  const project = await create({
    title: "Offline MCP test",
    tender,
    profile: { department: "ICAR" },
  });
  for (const status of ["success", "cached"]) {
    const run = await start(project, true);
    await investigate(run);
    const w = await workspace(project, run);
    expect(w.summary?.discovery).toHaveLength(1);
    const trace = w.summary!.discovery![0];
    expect(trace.hops.map((h) => h.url)).toEqual([page, pdf]);
    expect(
      trace.hops.map((h) => w.executions.find((c) => c.id === h.execution)),
    ).toMatchObject([
      { transport: "MCP", service: "Tavily", status, sources: 1 },
      { transport: "MCP", service: "Firecrawl", status, sources: 1 },
    ]);
    expect(w.summary?.findings.flatMap((f) => f.history)).toContainEqual(
      expect.objectContaining({
        document: trace.document,
        field: "emd",
        page: 1,
      }),
    );
    expect(w.executions.reduce((n, c) => n + c.reserved, 0)).toBe(
      status === "success" ? 10 : 0,
    );
    expect(fetchMock).toHaveBeenCalledTimes(10);
  }
  vi.stubEnv("PRODUCK_APPROVED_REQUESTS", JSON.stringify(grants.slice(0, -1)));
  const run = await start(project, true);
  await investigate(run);
  const blocked = await workspace(project, run);
  expect(blocked.selected?.status).toBe("partial");
  expect(blocked.summary?.missing).toContain(
    "No eligible PDF returned for " + goal,
  );
  expect(blocked.summary?.discovery).toEqual([]);
  expect(fetchMock).toHaveBeenCalledTimes(10);
  expect(download).toHaveBeenCalledTimes(2);
}, 25000);
