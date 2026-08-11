import { load, type CheerioAPI, type Cheerio } from "cheerio";
import type { AnyNode } from "domhandler";
import type { CollectedItem, CollectorParseInput } from "../types";

export type SourceParser = (input: CollectorParseInput) => CollectedItem[];

export type SlotPayload = { sourceUrl: string; contentType: string; data: unknown };

export function slotPayloads(input: CollectorParseInput): SlotPayload[] {
  if (input.payload.contentType !== "application/x.travel-radar-slots+json") return [];
  const parsed: unknown = JSON.parse(input.payload.body);
  return Array.isArray(parsed)
    ? parsed.filter((value): value is SlotPayload => Boolean(value) && typeof value === "object" && "sourceUrl" in value)
    : [];
}

export function document(body: string): CheerioAPI {
  return load(body);
}

export function clean(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

export function absoluteUrl(href: string | undefined, baseUrl: string): string {
  try {
    return new URL(href || baseUrl, baseUrl).toString();
  } catch {
    return baseUrl;
  }
}

export function contentHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export function isoDate(value: string | null | undefined): string | null {
  const text = clean(value);
  if (!text) return null;

  const normalized = text
    .replace(/年|\//g, "-")
    .replace(/月/g, "-")
    .replace(/日/g, "")
    .replace(/\./g, "-");
  const numeric = normalized.match(/(20\d{2}|25\d{2})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (numeric) {
    let year = Number(numeric[1]);
    if (year > 2400) year -= 543;
    const month = numeric[2].padStart(2, "0");
    const day = numeric[3].padStart(2, "0");
    const hour = (numeric[4] ?? "00").padStart(2, "0");
    const minute = numeric[5] ?? "00";
    return `${year}-${month}-${day}T${hour}:${minute}:00.000Z`;
  }

  const parsed = Date.parse(text);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

export function dateOnly(value: string | null | undefined): string | null {
  return isoDate(value)?.slice(0, 10) ?? null;
}

export function item(
  title: string,
  url: string,
  options: Partial<Omit<CollectedItem, "title" | "url">> = {},
): CollectedItem {
  const normalizedTitle = clean(title);
  return {
    title: normalizedTitle,
    displayTitle: options.displayTitle ?? normalizedTitle,
    url,
    publishedAt: options.publishedAt ?? null,
    contentHash: options.contentHash ?? contentHash(`${normalizedTitle}|${url}`),
    eventStart: options.eventStart ?? null,
    eventEnd: options.eventEnd ?? null,
    eventKey: options.eventKey ?? "",
    eventType: options.eventType ?? "",
    region: options.region ?? null,
    details: options.details ?? {},
  };
}

export function elementText($: CheerioAPI, element: AnyNode, selector?: string): string {
  const root: Cheerio<AnyNode> = $(element);
  return clean(selector ? root.find(selector).first().text() : root.text());
}

export function unique(items: CollectedItem[]): CollectedItem[] {
  const urls = new Set<string>();
  return items.filter((entry) => entry.title && !urls.has(entry.url) && urls.add(entry.url));
}

export function parseState(input: CollectorParseInput, selector: string): CollectedItem[] {
  const $ = document(input.payload.body);
  const region = $(selector).first();
  const title = clean(region.find("h1, h2, h3, .title").first().text()) || input.source.name;
  const state = clean(region.text() || $("main").text() || $("body").text());
  if (!state) return [];
  return [item(title, input.source.url, { contentHash: contentHash(state) })];
}

export function eventDates(text: string): { eventStart: string | null; eventEnd: string | null } {
  const asDate = (year: string, month: number | string, day: string) => {
    const numericMonth = Number(month);
    const numericDay = Number(day);
    const value = `${year}-${String(numericMonth).padStart(2, "0")}-${String(numericDay).padStart(2, "0")}`;
    const parsed = new Date(`${value}T00:00:00Z`);
    return parsed.getUTCFullYear() === Number(year)
      && parsed.getUTCMonth() + 1 === numericMonth
      && parsed.getUTCDate() === numericDay
      ? value
      : null;
  };
  const matches = [...text.matchAll(/(20\d{2})[./-](\d{1,2})[./-](\d{1,2})/g)]
    .map((match) => asDate(match[1], match[2], match[3]))
    .filter((date): date is string => Boolean(date));
  if (matches.length) return {
    eventStart: matches[0],
    eventEnd: matches[1] ?? matches[0],
  };

  const months: Record<string, number> = {
    january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
    july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
  };
  const names = Object.keys(months).join("|");
  const sameMonth = text.match(new RegExp(`\\b(${names})\\s+(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?\\s*(?:-|–|—|to)\\s*(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?[,]?\\s+(20\\d{2})`, "i"));
  if (sameMonth) {
    const month = months[sameMonth[1].toLocaleLowerCase("en-US")];
    return {
      eventStart: asDate(sameMonth[4], month, sameMonth[2]),
      eventEnd: asDate(sameMonth[4], month, sameMonth[3]),
    };
  }
  const single = text.match(new RegExp(`\\b(${names})\\s+(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?[,]?\\s+(20\\d{2})`, "i"));
  if (single) {
    const date = asDate(single[3], months[single[1].toLocaleLowerCase("en-US")], single[2]);
    return { eventStart: date, eventEnd: date };
  }
  return { eventStart: null, eventEnd: null };
}
