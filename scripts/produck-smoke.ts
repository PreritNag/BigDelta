import {
  catalogSummary,
  publishedCatalog,
} from "../src/integrations/produck/catalog";
const mode = process.argv[2];
if (
  process.argv[3] !== "--approved" ||
  process.env.PRODUCK_LIVE_MODE !== "true"
) {
  console.info(
    "Offline preview from Produck's published catalog. No requests sent. Account access unverified.",
  );
  console.info(publishedCatalog);
} else {
  if (process.env.PRODUCK_TRANSPORT === "MCP" && mode !== "handshake")
    throw Error("Use handshake for MCP or the workspace for investigation.");
  const { request, discover, enabled } = await import("../src/runtime");
  const { uid } = await import("../src/db");
  const log = async (title: string) => console.info(title);
  let calls = 0;
  const tick = () => {
    if (++calls > (mode === "discover" ? 1 : 3)) throw Error("Limit");
  };
  if (mode === "handshake" && process.env.PRODUCK_TRANSPORT === "MCP") {
    const { Hosted } = await import("../src/integrations/produck/transport");
    const id = uid();
    const session = new Hosted(id);
    console.info("MCP ledger run", id, new Date().toISOString());
    try {
      const names = await session.open();
      console.info(session.diagnostics);
      if (!names.includes("search") || !names.includes("execute"))
        throw Error("Required MCP schemas unavailable");
    } finally {
      await session.close();
    }
  } else if (mode === "discover") {
    const result = await request(uid(), "services", {}, tick, log);
    console.info(catalogSummary(result));
  } else if (mode === "execute" && enabled()) {
    // The three-request smoke limit fits one scoped search, one schema and one call.
    const configured = JSON.parse(process.env.PRODUCK_BINDINGS!);
    const services = new Set(
      configured.routes
        .filter((r: { task: string }) => r.task === "search")
        .map((r: { service: string }) => r.service),
    );
    if (services.size !== 1)
      throw Error(
        "Configure exactly one reviewed search provider for the execution smoke test.",
      );
    const links = await discover(
      uid(),
      "GEM/2024/B/4951284 official MEA corrigendum PDF",
      "",
      tick,
      log,
    );
    if (!links.length) throw Error("No official result");
  } else throw Error("Missing mode or reviewed route configuration");
}
