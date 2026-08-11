import type { CollectedItem, CollectorSource } from "../collectors/types";

export type EventMetadata = Pick<
  CollectedItem,
  "displayTitle" | "eventKey" | "eventType" | "region" | "details"
>;

type EventInput = Pick<
  CollectedItem,
  "title" | "publishedAt" | "eventStart" | "eventEnd"
> & Partial<EventMetadata>;

const ISSUE_WORDS = /\b(?:advisory|alert|announcement|breaking|bulletin|information|latest|news|notice|official|update|updated)\b/gi;
const YEAR = /\b(?:19|20)\d{2}\b/g;

export function eventSlug(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(YEAR, " ")
    .replace(ISSUE_WORDS, " ")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    || "unknown";
}

function clean(value: string | null | undefined): string {
  return (value ?? "").normalize("NFKC").replace(/\s+/g, " ").trim();
}

function compactDetails(details: Record<string, string | null | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(details)
      .map(([key, value]) => [key, clean(value)] as const)
      .filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
}

function timeBucket(value: string | null, hours: number): string {
  const date = value ? new Date(value) : new Date(0);
  const timestamp = Number.isNaN(date.getTime()) ? 0 : date.getTime();
  return String(Math.floor(timestamp / (hours * 60 * 60 * 1000)));
}

function inferredRegion(title: string): string {
  const withoutMeasures = title
    .replace(/\b(?:magnitude|mag\.?|m)\s*\d+(?:\.\d+)?\b/gi, " ")
    .replace(/\b(?:intensity|seismic intensity)\s*[\w+.-]+\b/gi, " ")
    .replace(/\b(?:earthquake|quake|warning|alert|advisory)\b/gi, " ")
    .replace(/[|/,:()[\]—–-]+/g, " ");
  return clean(withoutMeasures).slice(0, 100);
}

function periodFor(item: EventInput): string {
  if (item.eventStart && item.eventEnd) return `${item.eventStart} ~ ${item.eventEnd}`;
  return item.eventStart ?? item.eventEnd ?? "";
}

function fallbackMetadata(source: CollectorSource, item: EventInput): EventMetadata {
  const title = clean(item.displayTitle || item.title);
  const region = clean(item.region) || null;
  const details = compactDetails(item.details ?? {});
  return {
    displayTitle: title,
    eventKey: clean(item.eventKey) || `${source.category}:${eventSlug(title)}`,
    eventType: clean(item.eventType) || source.category,
    region,
    details: Object.keys(details).length ? details : { summary: title },
  };
}

function typhoonMetadata(source: CollectorSource, item: EventInput): EventMetadata {
  const base = fallbackMetadata(source, item);
  const name = clean(
    item.details?.name
      || item.title.match(/(?:typhoon|tropical (?:storm|depression))\s*(?:no\.?\s*)?([\p{L}\p{N}-]+)/iu)?.[1]
      || item.title.match(/\bT(\d{4})\s*\(([^)]+)\)/i)?.[2]
      || "",
  );
  const identity = clean(item.eventKey) || name || base.displayTitle;
  return {
    ...base,
    eventType: "typhoon",
    eventKey: `typhoon:${eventSlug(identity)}`,
    displayTitle: name ? `Typhoon ${name}` : base.displayTitle,
    details: compactDetails({
      location: item.details?.location,
      route: item.details?.route,
      affectedAreas: item.details?.affectedAreas,
      timing: item.details?.timing || item.publishedAt,
      ...item.details,
    }),
  };
}

function earthquakeMetadata(source: CollectorSource, item: EventInput): EventMetadata {
  const base = fallbackMetadata(source, item);
  const region = clean(item.region || item.details?.region || inferredRegion(item.title)) || "Unknown area";
  const officialIdentity = clean(item.eventKey);
  const magnitude = clean(item.details?.magnitude || item.title.match(/(?:magnitude|mag\.?|\bM)\s*([0-9.]+)/i)?.[1]);
  const intensity = clean(item.details?.intensity || item.title.match(/(?:intensity|max\.?\s*intensity)\s*([\w+.-]+)/i)?.[1]);
  const time = clean(item.details?.time || item.publishedAt);
  return {
    ...base,
    eventType: "earthquake",
    eventKey: officialIdentity
      ? `earthquake:${eventSlug(officialIdentity)}`
      : `earthquake:${eventSlug(region)}:${timeBucket(item.publishedAt, 6)}`,
    region,
    displayTitle: `${region} earthquake`,
    details: compactDetails({ region, magnitude, intensity, time, ...item.details }),
  };
}

function transportMetadata(source: CollectorSource, item: EventInput): EventMetadata {
  const base = fallbackMetadata(source, item);
  const line = clean(item.details?.line || item.title.match(/(?:the\s+)?(.+?\bLine)\b/i)?.[1] || item.title.split(/[:|–—-]/)[0]);
  const status = clean(item.details?.status || item.title.match(/\b(delay(?:ed)?|suspend(?:ed|sion)?|cancel(?:led|lation)?|operation resumed|operation will resume|normal operation|closed|closure)\b/i)?.[0]);
  const cause = clean(item.details?.cause || item.title.match(/\bdue to\s+(.+?)(?:\.|$)/i)?.[1]);
  const issue = cause || status || base.displayTitle;
  return {
    ...base,
    eventType: "transport",
    eventKey: `transport:${eventSlug(line)}:${eventSlug(issue)}`,
    displayTitle: line && status ? `${line} · ${status}` : base.displayTitle,
    details: compactDetails({ line, status, section: item.details?.section, cause, ...item.details }),
  };
}

function aviationMetadata(source: CollectorSource, item: EventInput): EventMetadata {
  const base = fallbackMetadata(source, item);
  const operator = clean(item.details?.operator || item.title.match(/\b([\p{L}\p{N} .'-]+?(?:Airport|Airlines?|Airways|CAAC))\b/iu)?.[1] || source.name);
  const status = clean(item.details?.status || item.title.match(/\b(cancel(?:led|lation)?|delay(?:ed)?|suspend(?:ed|sion)?|closed|restriction|notice|measure(?:s)?)\b/i)?.[0]);
  const target = clean(item.details?.target);
  const issue = clean(item.eventKey) || clean(`${status} ${target}`) || base.displayTitle;
  return {
    ...base,
    eventType: "aviation",
    eventKey: `aviation:${eventSlug(operator)}:${eventSlug(issue || base.displayTitle)}`,
    details: compactDetails({ operator, status, target, period: item.details?.period || periodFor(item), ...item.details }),
  };
}

function entryMetadata(source: CollectorSource, item: EventInput): EventMetadata {
  const base = fallbackMetadata(source, item);
  const change = clean(item.details?.change || base.displayTitle);
  return {
    ...base,
    eventType: "entry",
    eventKey: `entry:${source.country.toLocaleLowerCase("en-US")}:${eventSlug(item.eventKey || change)}`,
    details: compactDetails({
      change,
      effectiveDate: item.details?.effectiveDate || item.eventStart,
      target: item.details?.target,
      conditions: item.details?.conditions,
      ...item.details,
    }),
  };
}

function festivalMetadata(source: CollectorSource, item: EventInput): EventMetadata {
  const base = fallbackMetadata(source, item);
  const canonical = clean(item.eventKey || base.displayTitle)
    .replace(/^\d+(?:st|nd|rd|th)\s+/i, "")
    .replace(/\b(?:opens?|kicks? off|highlights?|calendar|event and calendar)\b.*$/i, "")
    .replace(/\b(?:spring|summer|autumn|fall|winter)\s+season\b/gi, "")
    .replace(YEAR, " ");
  const namedEvent = clean(
    canonical.match(/^(.+?\b(?:festival|fest|carnival|expo|marathon|fair|matsuri|celebrations?))\b/i)?.[1]
      || canonical.match(/^(.+?(?:축제|행사|祭|まつり))/u)?.[1]
      || canonical,
  );
  return {
    ...base,
    eventType: "festival",
    eventKey: `festival:${eventSlug(namedEvent || base.displayTitle)}`,
    details: compactDetails({
      location: item.details?.location || item.region,
      period: item.details?.period || periodFor(item),
      type: item.details?.type || "Festival / Event",
      ...item.details,
    }),
  };
}

function weatherMetadata(source: CollectorSource, item: EventInput): EventMetadata {
  const base = fallbackMetadata(source, item);
  const region = clean(item.region || item.details?.region || (source.id === "th-tmd-warning" ? "Thailand" : inferredRegion(item.title))) || "All areas";
  const warning = clean(item.details?.warning || item.title)
    .replace(/\s+No\.?\s*\d+\s*\(\d+\/20\d{2}\)\s*$/i, "");
  return {
    ...base,
    eventType: "weather",
    eventKey: `weather:${eventSlug(region)}:${eventSlug(item.eventKey || warning)}`,
    region,
    details: compactDetails({
      region,
      warning,
      period: item.details?.period || periodFor(item),
      impact: item.details?.impact,
      ...item.details,
    }),
  };
}

export function structureEvent(source: CollectorSource, item: EventInput): EventMetadata {
  const hint = `${source.id} ${item.eventType ?? ""} ${item.title}`;
  if (/typhoon|cyclone|颱風|台風/i.test(hint)) return typhoonMetadata(source, item);
  if (source.category === "disaster" || /earthquake|quake|地震/i.test(hint)) return earthquakeMetadata(source, item);
  if (source.category === "transport") return transportMetadata(source, item);
  if (source.category === "aviation") return aviationMetadata(source, item);
  if (source.category === "entry") return entryMetadata(source, item);
  if (source.category === "festival") return festivalMetadata(source, item);
  if (source.category === "weather") return weatherMetadata(source, item);
  return fallbackMetadata(source, item);
}

export function applyEventStructure(source: CollectorSource, item: CollectedItem): CollectedItem {
  return { ...item, ...structureEvent(source, item) };
}
