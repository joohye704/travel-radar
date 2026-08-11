export const COLLECTOR_TYPES = [
  "LIST",
  "STATE",
  "EVENT_LIST",
  "CONTENT_HASH",
] as const;

export type CollectorType = (typeof COLLECTOR_TYPES)[number];

export type CollectorSource = {
  id: string;
  name: string;
  url: string;
  country: string;
  category: string;
  collectorType: CollectorType;
  failCount: number;
  headers?: Record<string, string>;
  config?: Record<string, unknown>;
};

export type CollectedItem = {
  title: string;
  displayTitle: string;
  url: string;
  publishedAt: string | null;
  contentHash: string | null;
  eventStart: string | null;
  eventEnd: string | null;
  eventKey: string;
  eventType: string;
  region: string | null;
  details: Record<string, string>;
};

export type CollectorPayload = {
  body: string;
  contentType: string | null;
  status: number;
  finalUrl: string;
};

export type CollectorFetcher = (
  url: string,
  init?: RequestInit,
) => Promise<Response>;

export type CollectorFetchInput = {
  source: CollectorSource;
  fetcher: CollectorFetcher;
  signal?: AbortSignal;
  variables?: Record<string, string | undefined>;
};

export type CollectorParseInput = {
  source: CollectorSource;
  payload: CollectorPayload;
  fetcher?: CollectorFetcher;
  signal?: AbortSignal;
};

export type CollectorHandler = {
  type: CollectorType;
  fetch: (input: CollectorFetchInput) => Promise<CollectorPayload>;
  parse: (input: CollectorParseInput) => Promise<CollectedItem[]>;
};

export type SourceCollectionUpdate = {
  lastCheckedAt: string;
  lastSuccessAt?: string;
  failCount: number;
  lastError: string | null;
};

export type CollectionSuccess = {
  ok: true;
  sourceId: string;
  collectorType: CollectorType;
  items: CollectedItem[];
  sourceUpdate: SourceCollectionUpdate & { lastSuccessAt: string };
};

export type CollectionFailure = {
  ok: false;
  sourceId: string;
  collectorType: CollectorType;
  items: [];
  error: string;
  sourceUpdate: SourceCollectionUpdate;
};

export type CollectionResult = CollectionSuccess | CollectionFailure;

export type CollectorContext = {
  fetcher?: CollectorFetcher;
  now?: () => Date;
  signal?: AbortSignal;
  variables?: Record<string, string | undefined>;
};
