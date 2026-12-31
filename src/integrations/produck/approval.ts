import { isDeepStrictEqual } from "node:util";
import { check } from "../../db";
import { maximum } from "./ledger";
export function preflight(
  transport: "MCP" | "REST",
  service: string,
  operation: string,
  payload: object,
) {
  const expected = { transport, service, operation, payload, max: maximum() };
  let grants: unknown;
  try {
    grants = JSON.parse(process.env.PRODUCK_APPROVED_REQUESTS || "[]");
  } catch {
    grants = [];
  }
  check(
    Array.isArray(grants) &&
      grants.some((entry) => isDeepStrictEqual(expected, entry)),
    "No explicit approval for this service, request and maximum charge",
  );
}
