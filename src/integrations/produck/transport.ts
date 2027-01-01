import { preflight } from "./approval";
import { z } from "zod";
import { check, json } from "../../db";
import { digest } from "../../documents";
import { bounded } from "./limit";
import { ProduckClient } from "./client";
import { reserve, settle, type Entry } from "./ledger";

export type Operation =
  "services" | "search" | "route" | "call" | "search/code" | "execute";
export type Transport = {
  invoke: (op: Operation, payload: Record<string, unknown>) => Promise<unknown>;
};
export function rest(entry: Entry, signal?: AbortSignal): Transport {
  return {
    async invoke(op, body) {
      preflight("REST", entry.service, op, body);
      let id = 0;
      const start = Date.now();
      const client = new ProduckClient({
        apiKey: process.env.PRODUCK_API_KEY || "",
        signal,
        authorize: async () => {
          id = await reserve(entry);
        },
      });
      try {
        const data = await (op === "services"
          ? client.getServices()
          : op === "route"
            ? client.getRoute(String(body.id))
            : op === "search"
              ? client.search(body)
              : op === "call"
                ? client.call(body)
                : op === "execute"
                  ? client.execute(program(body))
                  : client.searchCode(program(body)));
        const result = normalize(data);
        const remote =
          "runId" in result &&
          typeof result.runId === "string" &&
          /^[\da-f-]{36}$/i.test(result.runId)
            ? result.runId
            : undefined;
        await settle(id, start, true, remote);
        return result;
      } catch (e) {
        if (id) await settle(id, start, false);
        throw e;
      }
    },
  };
}
export function normalize(data: unknown) {
  check(
    data &&
      typeof data === "object" &&
      !("error" in data && data.error) &&
      !("success" in data && data.success === false),
    "Invalid provider response",
  );
  return data;
}
import { program } from "./program";
const envelope = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.number(),
  result: z.record(z.string(), z.unknown()),
});
const tools = z.object({
  tools: z
    .array(
      z.object({
        name: z.string(),
        inputSchema: z.record(z.string(), z.unknown()),
      }),
    )
    .max(128),
});
const versions = ["2025-11-25", "2025-06-18", "2025-03-26"];
export class Hosted implements Transport {
  private session = "";
  private version = "";
  private seq = 0;
  private current = "Produck MCP";
  private available = new Set<string>();
  constructor(
    private run: string,
    private signal?: AbortSignal,
    private tick: () => void = () => {},
    private service = "Produck MCP",
  ) {}
  private async rpc(method: string, params: object = {}, notification = false) {
    const apiKey = process.env.PRODUCK_API_KEY;
    check(apiKey && process.env.PRODUCK_LIVE_MODE === "true", "Live disabled");
    const id = ++this.seq,
      del = method === "close",
      start = Date.now();
    const service = method === "tools/call" ? this.current : "Produck MCP";
    preflight("MCP", service, method, params);
    this.tick();
    const key = await reserve({
      run: this.run,
      service,
      operation: method,
      request:
        method === "tools/call"
          ? String((params as { name: string }).name)
          : method,
      transport: "MCP",
      fingerprint: digest(json([method, params])),
    });
    try {
      const response = await fetch("https://agentic.tryproduck.com/mcp", {
        method: del ? "DELETE" : "POST",
        redirect: "error",
        headers: {
          Authorization: "Bearer " + apiKey,
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
          ...(this.version ? { "MCP-Protocol-Version": this.version } : {}),
          ...(this.session ? { "Mcp-Session-Id": this.session } : {}),
        },
        body: del
          ? undefined
          : json({
              jsonrpc: "2.0",
              ...(!notification ? { id } : {}),
              method,
              params,
            }),
        signal: AbortSignal.any([
          AbortSignal.timeout(15000),
          ...(this.signal ? [this.signal] : []),
        ]),
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        check(false, "MCP request rejected");
      }
      if (method === "initialize")
        this.session =
          z
            .string()
            .regex(/^[\x21-\x7e]{1,256}$/)
            .nullable()
            .parse(response.headers.get("mcp-session-id")) ?? "";
      let data: Record<string, unknown> = {};
      if (!notification && !del) {
        const event = response.headers
          .get("content-type")
          ?.includes("text/event-stream");
        const parsed = envelope.parse(
          await bounded(response, 4000000, event ? id : undefined),
        );
        check(
          parsed.id === id && parsed.result.isError !== true,
          "MCP response rejected",
        );
        data = parsed.result;
      } else await response.body?.cancel();
      await settle(key, start, true);
      return data;
    } catch (e) {
      await settle(key, start, false);
      throw e;
    }
  }
  async open() {
    check(!this.version, "Already initialized");
    const init = await this.rpc("initialize", {
      protocolVersion: versions[0],
      capabilities: {},
      clientInfo: { name: "BidDelta", version: "3.0" },
    });
    const v = z
      .object({
        protocolVersion: z.enum(versions),
        capabilities: z.object({ tools: z.object({}) }),
      })
      .parse(init);
    this.version = v.protocolVersion;
    await this.rpc("notifications/initialized", {}, true);
    const list = tools.parse(await this.rpc("tools/list"));
    for (const t of list.tools) {
      if (!["search", "execute"].includes(t.name)) continue;
      const s = z
        .object({
          type: z.literal("object"),
          properties: z
            .object({
              code: z
                .object({
                  type: z.literal("string"),
                  description: z.string().optional(),
                  minLength: z.number().int().nonnegative().optional(),
                  maxLength: z.number().int().positive().optional(),
                })
                .strict(),
            })
            .strict(),
          required: z.tuple([z.literal("code")]),
          additionalProperties: z.boolean().optional(),
          $schema: z.string().optional(),
          description: z.string().optional(),
        })
        .strict();
      if (s.safeParse(t.inputSchema).success) this.available.add(t.name);
    }
    return [...this.available];
  }
  async invoke(
    op: Operation,
    payload: Record<string, unknown>,
    service = this.service,
  ) {
    this.current = service;
    const name = op === "search/code" ? "search" : op;
    check(
      (op === "search/code" || op === "execute") && this.available.has(name),
      "Unsupported MCP capability",
    );
    const data = await this.rpc("tools/call", {
      name,
      arguments: { code: program(payload) },
    });
    if (data.structuredContent) return normalize(data.structuredContent);
    const text = z
      .tuple([z.object({ type: z.literal("text"), text: z.string() })])
      .parse(data.content)[0].text;
    return normalize(JSON.parse(text));
  }
  async close() {
    try {
      if (this.session) await this.rpc("close");
    } finally {
      this.available.clear();
      this.session = "";
      this.version = "";
    }
  }
}
