import { createCollectorDispatcher } from "../dispatcher";
import { defineCollector, fetchText } from "../http";
import type { CollectionResult, CollectorContext, CollectorFetchInput, CollectorPayload, CollectorType } from "../types";
import { parserFor } from "../parsers";
import { enrichEventDetails } from "../parsers/event-detail";
import { applyEventStructure } from "../../events/structure";
import { sourceById, type TravelRadarSource } from "./registry";

async function fetchSource(input: CollectorFetchInput): Promise<CollectorPayload> {
  const source = input.source as TravelRadarSource;
  if (source.fetchUrls?.length) return fetchSlots(input, source.fetchUrls);
  if (!source.fetchUrl) return fetchText(input);
  const fetchUrl = authorizedUrl(source, input.variables);
  const response = await fetchWithRetry(input, fetchUrl);
  if (!response.ok) throw new Error(`HTTP ${response.status} while collecting ${source.name}`);
  return {
    body: await response.text(),
    contentType: response.headers.get("content-type"),
    status: response.status,
    finalUrl: response.url || fetchUrl,
  };
}

async function fetchWithRetry(input: CollectorFetchInput, url: string): Promise<Response> {
  let response: Response | undefined;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    response = await input.fetcher(url, { headers: input.source.headers, signal: input.signal });
    if (response.status < 500) return response;
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
  }
  return response as Response;
}

function authorizedUrl(
  source: TravelRadarSource,
  variables: Record<string, string | undefined> | undefined,
): string {
  if (!source.fetchUrl) return source.url;
  const authorizationEnv = source.config?.authorizationEnv;
  if (typeof authorizationEnv !== "string") return source.fetchUrl;
  const authorization = variables?.[authorizationEnv];
  if (!authorization) throw new Error(`Missing ${authorizationEnv} for ${source.name}`);
  const url = new URL(source.fetchUrl);
  url.searchParams.set("Authorization", authorization);
  return url.toString();
}

async function fetchSlots(
  input: CollectorFetchInput,
  urls: readonly string[],
): Promise<CollectorPayload> {
  const source = input.source as TravelRadarSource;
  const responses = await Promise.all(
    urls.map((url) => fetchWithRetry(input, url)),
  );
  const available = responses.filter((response) => response.ok);
  if (!available.length) {
    const statuses = responses.map((response) => response.status).join(", ");
    throw new Error(`HTTP ${statuses} while collecting ${source.name}`);
  }
  const records = await Promise.all(available.map(async (response) => {
    const body = await response.text();
    const contentType = response.headers.get("content-type") ?? "";
    const data = /^[\s\r\n]*[\[{]/.test(body)
      ? JSON.parse(body)
      : body;
    return { sourceUrl: response.url || urls[responses.indexOf(response)], contentType, data };
  }));
  return {
    body: JSON.stringify(records),
    contentType: "application/x.travel-radar-slots+json",
    status: 200,
    finalUrl: source.url,
  };
}

const handler = (type: CollectorType) => defineCollector({
  type,
  fetch: fetchSource,
  parse: async (input) => {
    const parsed = parserFor(input.source.id)(input);
    const enriched = type === "EVENT_LIST" && input.fetcher
      ? await enrichEventDetails(input.source, parsed, input.fetcher, input.signal)
      : parsed;
    return enriched.map((entry) => applyEventStructure(input.source, entry));
  },
});

export const travelRadarCollector = createCollectorDispatcher([
  handler("LIST"),
  handler("STATE"),
  handler("EVENT_LIST"),
  handler("CONTENT_HASH"),
]);

export function collectSource(
  sourceId: string,
  context?: CollectorContext,
  sourceState?: { failCount: number },
): Promise<CollectionResult> {
  const source = sourceById.get(sourceId);
  if (!source) throw new Error(`Unknown source: ${sourceId}`);
  return travelRadarCollector.collect(
    sourceState ? { ...source, failCount: sourceState.failCount } : source,
    context,
  );
}
