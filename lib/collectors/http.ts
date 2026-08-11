import type {
  CollectorFetchInput,
  CollectorHandler,
  CollectorParseInput,
  CollectorPayload,
  CollectorType,
  CollectedItem,
} from "./types";

export async function fetchText({
  source,
  fetcher,
  signal,
}: CollectorFetchInput): Promise<CollectorPayload> {
  const response = await fetcher(source.url, {
    headers: source.headers,
    signal,
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} while collecting ${source.name}`);
  }

  return {
    body: await response.text(),
    contentType: response.headers.get("content-type"),
    status: response.status,
    finalUrl: response.url || source.url,
  };
}

export function defineCollector({
  type,
  parse,
  fetch = fetchText,
}: {
  type: CollectorType;
  parse: (input: CollectorParseInput) => Promise<CollectedItem[]>;
  fetch?: (input: CollectorFetchInput) => Promise<CollectorPayload>;
}): CollectorHandler {
  return { type, fetch, parse };
}
