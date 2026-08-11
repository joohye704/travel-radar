import type { CollectedItem, CollectorFetcher, CollectorSource } from "../types";
import { clean, document, eventDates } from "./shared";

type JsonLd = Record<string, unknown>;

function jsonLdEvents(value: unknown): JsonLd[] {
  if (Array.isArray(value)) return value.flatMap(jsonLdEvents);
  if (!value || typeof value !== "object") return [];
  const row = value as JsonLd;
  const nested = jsonLdEvents(row["@graph"]);
  return String(row["@type"] ?? "").toLocaleLowerCase("en-US").includes("event") ? [row, ...nested] : nested;
}

function locationText(value: unknown): string {
  if (typeof value === "string") return clean(value);
  if (!value || typeof value !== "object") return "";
  const row = value as JsonLd;
  const address = row.address;
  if (typeof address === "string") return clean(`${row.name ?? ""} ${address}`);
  if (address && typeof address === "object") {
    const parts = Object.values(address as JsonLd).filter((entry) => typeof entry === "string");
    return clean(`${row.name ?? ""} ${parts.join(" ")}`);
  }
  return clean(String(row.name ?? ""));
}

function detailFromHtml(body: string): Partial<CollectedItem> {
  const $ = document(body);
  const labeledValue = (labels: RegExp) => {
    const label = $("dt, th, [class*='label']").filter((_, node) => labels.test(clean($(node).text()))).first();
    return clean(label.next("dd, td, [class*='value']").first().text());
  };
  let structured: JsonLd | undefined;
  $("script[type='application/ld+json']").each((_, node) => {
    try {
      structured ??= jsonLdEvents(JSON.parse($(node).text()))[0];
    } catch {
      // Invalid publisher JSON-LD does not invalidate the official page.
    }
  });
  const eventDateText = $("main p, article p, main li, article li")
    .map((_, node) => clean($(node).text()))
    .get()
    .filter((text) => /\b(?:event|festival|held|from|on|period|scheduled|take(?:s)? place)\b/i.test(text) && /\b20\d{2}\b/.test(text))
    .slice(0, 4)
    .join(" ");
  const dates = eventDates(`${structured?.startDate ?? ""} ${structured?.endDate ?? ""} ${labeledValue(/^(?:date|dates|when|period)$/i)} ${eventDateText}`);
  const prose = $(".mod-wysiwyg__text, main p, article p")
    .map((_, node) => clean($(node).text()))
    .get()
    .join(" ");
  const periodText = clean(
    prose.match(/\b(?:from\s+)?(?:(?:early|mid|late)\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+\d{1,2})?\s*(?:to|through|until|[-–—])\s*(?:(?:early|mid|late)\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December)(?:\s+\d{1,2})?(?:,?\s+20\d{2})?/i)?.[0]
      ?? prose.match(/\d{1,2}월\s*(?:초|중순|말)?(?:에서|부터)\s*\d{1,2}월\s*(?:초|중순|말)?(?:까지)?/)?.[0]
      ?? "",
  );
  const location = clean(
    locationText(structured?.location)
      || labeledValue(/^(?:address|location|venue|place)$/i)
      || $(".mod-keyvisual-detail__location, [itemprop='location'], [itemprop='address'], .location, .venue").first().text(),
  );
  const description = clean(
    String(structured?.description ?? "")
      || $(".mod-wysiwyg__lead").first().text()
      || $("meta[name='description']").attr("content")
      || "",
  ).slice(0, 240);
  return {
    eventStart: dates.eventStart,
    eventEnd: dates.eventEnd,
    region: location || null,
    details: {
      ...(location ? { location } : {}),
      ...(dates.eventStart || dates.eventEnd
        ? { period: dates.eventStart === dates.eventEnd ? dates.eventStart ?? "" : `${dates.eventStart ?? ""} ~ ${dates.eventEnd ?? ""}` }
        : periodText ? { period: periodText } : {}),
      ...(description ? { description } : {}),
    },
  };
}

export async function enrichEventDetails(
  source: CollectorSource,
  items: CollectedItem[],
  fetcher: CollectorFetcher,
  signal?: AbortSignal,
): Promise<CollectedItem[]> {
  const candidates = items
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => entry.url !== source.url && (!entry.eventStart || !entry.region || !entry.details.description))
    .slice(0, 8);
  if (!candidates.length) return items;

  const enriched = [...items];
  await Promise.all(candidates.map(async ({ entry, index }) => {
    try {
      const response = await fetcher(entry.url, { headers: source.headers, signal });
      if (!response.ok) return;
      const detail = detailFromHtml(await response.text());
      enriched[index] = {
        ...entry,
        eventStart: entry.eventStart ?? detail.eventStart ?? null,
        eventEnd: entry.eventEnd ?? detail.eventEnd ?? null,
        region: entry.region ?? detail.region ?? null,
        details: { ...detail.details, ...entry.details },
      };
    } catch {
      // Detail enrichment is optional; retain the list result on failure.
    }
  }));
  return enriched;
}
