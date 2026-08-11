import { load, type CheerioAPI, type Cheerio } from "cheerio";
import type { AnyNode } from "domhandler";
import type { CollectedItem, CollectorParseInput } from "../types";

export type SourceParser = (input: CollectorParseInput) => CollectedItem[];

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
    url,
    publishedAt: options.publishedAt ?? null,
    contentHash: options.contentHash ?? contentHash(`${normalizedTitle}|${url}`),
    eventStart: options.eventStart ?? null,
    eventEnd: options.eventEnd ?? null,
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
  const matches = [...text.matchAll(/(?:20\d{2}[./-])?\d{1,2}[./-]\d{1,2}/g)].map((match) => match[0]);
  return {
    eventStart: dateOnly(matches[0]),
    eventEnd: dateOnly(matches[1]),
  };
}
