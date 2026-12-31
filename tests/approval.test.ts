import { expect, it, vi, afterEach } from "vitest";
process.env.DATABASE_PATH = "data/preflight-" + crypto.randomUUID() + ".db";
const { preflight } = await import("../src/integrations/produck/approval");
const { request } = await import("../src/runtime");
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("fails closed before network for missing approvals or changes in scope, transport and price", async () => {
  const mock = vi.fn();
  vi.stubGlobal("fetch", mock);
  vi.stubEnv("PRODUCK_MAX_CHARGE", "2");
  vi.stubEnv("PRODUCK_LIVE_MODE", "true");
  vi.stubEnv("PRODUCK_API_KEY", "fake");
  vi.stubEnv("PRODUCK_CONFIRMED_BALANCE", "500");
  await expect(
    request(
      "blocked",
      "services",
      {},
      () => {},
      async () => {},
    ),
  ).rejects.toThrow(/approval/);
  expect(mock).not.toHaveBeenCalled();
  vi.stubEnv(
    "PRODUCK_APPROVED_REQUESTS",
    JSON.stringify([
      {
        transport: "REST",
        service: "Produck",
        operation: "services",
        payload: {},
        max: 2,
      },
    ]),
  );
  expect(() => preflight("REST", "Produck", "services", {})).not.toThrow();
  expect(() =>
    preflight("REST", "Produck", "services", { query: "other" }),
  ).toThrow();
  expect(() => preflight("MCP", "Produck", "services", {})).toThrow();
  vi.stubEnv("PRODUCK_MAX_CHARGE", "3");
  expect(() => preflight("REST", "Produck", "services", {})).toThrow();
});
