import { createCollectorDispatcher } from "../dispatcher";
import { defineCollector, fetchText } from "../http";
import type { CollectionResult, CollectorContext, CollectorFetchInput, CollectorPayload, CollectorType } from "../types";
import { parserFor } from "../parsers";
import { sourceById, type TravelRadarSource } from "./registry";

async function fetchSource(input: CollectorFetchInput): Promise<CollectorPayload> {
  const source = input.source as TravelRadarSource;
  if (source.fetchUrls?.length) return fetchJsonSlots(input, source.fetchUrls);
  if (!source.fetchUrl) return fetchText(input);
  const fetchUrl = authorizedUrl(source, input.variables);
  const response = await input.fetcher(fetchUrl, { headers: source.headers, signal: input.signal });
  if (!response.ok) throw new Error(`HTTP ${response.status} while collecting ${source.name}`);
  return {
    body: await response.text(),
    contentType: response.headers.get("content-type"),
    status: response.status,
    finalUrl: response.url || fetchUrl,
  };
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

async function fetchJsonSlots(
  input: CollectorFetchInput,
  urls: readonly string[],
): Promise<CollectorPayload> {
  const source = input.source as TravelRadarSource;
  const responses = await Promise.all(
    urls.map((url) => input.fetcher(url, { headers: source.headers, signal: input.signal })),
  );
  const available = responses.filter((response) => response.ok);
  if (!available.length) {
    const statuses = responses.map((response) => response.status).join(", ");
    throw new Error(`HTTP ${statuses} while collecting ${source.name}`);
  }
  const records = await Promise.all(available.map(async (response) => JSON.parse(await response.text())));
  return {
    body: JSON.stringify(records),
    contentType: "application/json",
    status: 200,
    finalUrl: source.url,
  };
}

const handler = (type: CollectorType) => defineCollector({
  type,
  fetch: fetchSource,
  parse: async (input) => parserFor(input.source.id)(input),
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
