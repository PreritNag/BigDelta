import snapshot from "./public-catalog.json";

export const candidateNames = ["Tavily", "Exa", "Firecrawl"] as const;
export const publishedCatalog = {
  source: snapshot.source,
  checked: snapshot.checked,
  total: snapshot.providers.length,
  candidates: snapshot.providers.filter((p) =>
    candidateNames.some((n) => n === p.name),
  ),
};

// A summary is safe to print even when the payload contains private connection data.
export function catalogSummary(response: unknown) {
  const payload =
    response && typeof response === "object" && "data" in response
      ? response.data
      : response;
  const entries = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && "services" in payload
      ? payload.services
      : payload && typeof payload === "object" && "providers" in payload
        ? payload.providers
        : undefined;
  if (!Array.isArray(entries))
    return {
      catalog:
        "Unrecognized envelope. Inspect the local cache before any further request.",
    };
  const candidates = publishedCatalog.candidates
    .map((p) => p.providerId)
    .filter((name) =>
      entries.some((entry: unknown) => {
        if (typeof entry === "string") return entry.toLowerCase() === name;
        if (!entry || typeof entry !== "object") return false;
        return ["providerId", "provider", "id", "name", "slug"].some((key) => {
          const v = (entry as Record<string, unknown>)[key];
          return typeof v === "string" && v.toLowerCase() === name;
        });
      }),
    );
  return { catalogEntries: entries.length, matchedProviders: candidates };
}
