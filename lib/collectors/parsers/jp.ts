import type { CollectedItem, CollectorParseInput } from "../types";
import { absoluteUrl, clean, document, eventDates, isoDate, item, parseState, unique } from "./shared";

type JsonRecord = Record<string, unknown>;

function jsonRows(input: CollectorParseInput): JsonRecord[] {
  const parsed: unknown = JSON.parse(input.payload.body);
  const rows = Array.isArray(parsed)
    ? parsed
    : Object.values((parsed as JsonRecord).items ?? (parsed as JsonRecord).data ?? parsed as JsonRecord);
  return rows.filter((value): value is JsonRecord => Boolean(value) && typeof value === "object");
}

export function parseJmaCyclone(input: CollectorParseInput): CollectedItem[] {
  return unique(jsonRows(input).flatMap((row) => {
    const name = clean(String(row.name ?? ""));
    const meteorologicalInfos = Array.isArray(row.meteorologicalInfos)
      ? row.meteorologicalInfos as JsonRecord[]
      : [];
    const firstInfo = meteorologicalInfos[0];
    const classPart = firstInfo?.classPart as JsonRecord | undefined;
    const intensity = clean(String(classPart?.intensityAndTyphoonClass ?? classPart?.typhoonClassName ?? ""));
    const title = name
      ? `${name}${intensity ? ` — ${intensity}` : ""}`
      : intensity
        ? `${intensity} expected`
        : "JMA Tropical Cyclone Information";
    if (!title) return [];
    const number = clean(String(row.number ?? ""));
    const url = number
      ? `${input.source.url.replace(/\/$/, "")}/cyclone_detail.html?id=${encodeURIComponent(number)}&lang=en`
      : input.source.url;
    return [item(title, url, { publishedAt: isoDate(String(row.reportDateTime ?? "")) })];
  }));
}

export function parseJmaQuake(input: CollectorParseInput): CollectedItem[] {
  const seenEvents = new Set<string>();
  return unique(jsonRows(input).flatMap((row) => {
    const japaneseTitle = clean(String(row.ttl ?? ""));
    if (japaneseTitle && !["震源・震度情報", "遠地地震に関する情報"].includes(japaneseTitle)) return [];
    const eventKey = clean(String(row.eid ?? row.ctt ?? ""));
    if (eventKey && seenEvents.has(eventKey)) return [];
    if (eventKey) seenEvents.add(eventKey);
    const legacyTitle = clean(String(row.title ?? row.headline ?? row.name ?? row.event ?? ""));
    const place = clean(String(row.en_anm ?? row.anm ?? ""));
    const magnitude = clean(String(row.mag ?? ""));
    const intensity = clean(String(row.maxi ?? ""));
    const title = place
      ? `${place}${magnitude ? ` — M${magnitude}` : ""}${intensity ? ` / intensity ${intensity}` : ""}`
      : legacyTitle;
    if (!title) return [];
    const eventId = clean(String(row.ctt ?? ""));
    const legacyHref = String(row.url ?? row.link ?? row.json ?? input.source.url);
    const url = eventId
      ? `${input.source.url.replace(/\/$/, "")}/quake_detail.html?eventID=${encodeURIComponent(eventId)}&lang=en`
      : absoluteUrl(legacyHref, input.source.url);
    const published = String(row.rdt ?? row.reportDateTime ?? row.datetime ?? row.publishedAt ?? row.date ?? "");
    return [item(title, url, { publishedAt: isoDate(published) })];
  })).slice(0, 50);
}

export function parseJmaWarning(input: CollectorParseInput): CollectedItem[] {
  return parseState(input, "#contents, #map-container, main, body");
}

export function parseJrEast(input: CollectorParseInput): CollectedItem[] {
  return parseState(input, "#contents, .traininfo, main, body");
}

export function parseJntoEvents(input: CollectorParseInput): CollectedItem[] {
  const $ = document(input.payload.body);
  const results: CollectedItem[] = [];
  $("a[href*='spot/'], .c-card a, .article-list a").each((_, anchor) => {
    const link = $(anchor);
    const rawText = clean(link.text());
    const href = link.attr("href") ?? "";
    if (href.includes("spot/") && !/^EVENT\b/i.test(rawText) && !link.closest(".c-card, .article-list").length) return;
    const title = clean(
      link.find("h2, h3, h4, .title, [class*='title']").first().text()
      || rawText.replace(/^EVENT\s+(?:Festivals?\s*&\s*Events?|축제\s*&\s*행사|명소)\s*/i, ""),
    );
    if (title.length < 4) return;
    const dates = eventDates(clean(link.closest("article, li, .c-card, [class*='slide'], div").text()));
    results.push(item(title, absoluteUrl(link.attr("href"), input.payload.finalUrl), dates));
  });
  return unique(results).slice(0, 50);
}
