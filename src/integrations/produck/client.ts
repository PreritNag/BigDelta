import { program } from "./program";
import { bounded } from "./limit";
export const PRODUCK_REST_BASE_URL = "https://agentic.tryproduck.com/api/v1";

export type ProduckClientOptions = {
  apiKey: string;
  signal?: AbortSignal;
  authorize?: () => Promise<void>;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  logger?: (message: string) => void;
};

/** A deliberately small REST client. Each instance may make one request only. */
export class ProduckClient {
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly logger: (message: string) => void;
  private readonly authorize?: () => Promise<void>;
  private requestStarted = false;

  constructor(private options: ProduckClientOptions) {
    if (!options.apiKey.trim()) throw new Error("PRODUCK_API_KEY is required");
    this.apiKey = options.apiKey;
    this.authorize = options.authorize;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.logger = options.logger ?? ((message) => console.info(message));
  }

  /** Discovery may consume credits; callers must explicitly opt into one request. */
  getServices(): Promise<unknown> {
    return this.request("GET", "/services");
  }

  getRoute(routeId: string): Promise<unknown> {
    if (!/^[a-zA-Z0-9_.:/-]{1,200}$/.test(routeId) || routeId.includes(".."))
      throw new Error("routeId is required");
    return this.request(
      "GET",
      `/routes/${encodeURIComponent(routeId)}`,
      undefined,
      "/routes/:routeId",
    );
  }

  search(body: Record<string, unknown>): Promise<unknown> {
    return this.request("POST", "/search", body);
  }

  /** Produck accepts async JavaScript arrow-function source as the code string. */
  searchCode(code: string): Promise<unknown> {
    return this.request("POST", "/search/code", { code: program({ code }) });
  }

  call(body: Record<string, unknown>): Promise<unknown> {
    return this.request("POST", "/call", body);
  }

  /** The caller must provide a body matching a previously reviewed route schema. */
  execute(code: string): Promise<unknown> {
    return this.request("POST", "/execute", { code: program({ code }) });
  }

  private async request(
    method: "GET" | "POST",
    path: string,
    body?: Record<string, unknown>,
    logPath = path,
  ): Promise<unknown> {
    if (this.requestStarted) {
      throw new Error(
        "Request limit reached: one Produck request per client instance",
      );
    }
    this.requestStarted = true;
    if (!this.authorize || process.env.PRODUCK_LIVE_MODE !== "true")
      throw new Error("Live access disabled");
    await this.authorize();

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const startedAt = Date.now();
    try {
      const response = await this.fetchImpl(`${PRODUCK_REST_BASE_URL}${path}`, {
        method,
        redirect: "error",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: "application/json",
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: this.options.signal
          ? AbortSignal.any([controller.signal, this.options.signal])
          : controller.signal,
      });

      this.logger(
        `[produck] ${method} ${logPath} status=${response.status} duration_ms=${Date.now() - startedAt}`,
      );
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        // Do not include response bodies, request bodies, credentials, or query data in logs/errors.
        throw new Error(
          `Produck request failed: ${method} ${logPath} returned HTTP ${response.status}`,
        );
      }
      if (
        response.headers
          .get("content-type")
          ?.split(";")[0]
          .trim()
          .toLowerCase() !== "application/json"
      ) {
        await response.body?.cancel().catch(() => {});
        throw Error("Produck request failed: expected JSON");
      }
      return await bounded(response);
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.startsWith("Produck request failed:")
      )
        throw error;
      const timedOut = error instanceof Error && error.name === "AbortError";
      this.logger(
        `[produck] ${method} ${logPath} ${timedOut ? "timeout" : "network_error"} duration_ms=${Date.now() - startedAt}`,
      );
      throw new Error(
        timedOut
          ? "Produck request timed out"
          : "Produck request failed before an HTTP response",
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
