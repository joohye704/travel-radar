import type { CollectedItem, CollectorParseInput } from "../types";
import { absoluteUrl, clean, document, eventDates, isoDate, item, parseState, unique } from "./shared";

type JsonRecord = Record<string, unknown>;

export function parseCwaTyphoon(input: CollectorParseInput): CollectedItem[] {
  if (input.payload.body.trimStart().startsWith("{")) {
    const parsed: unknown = JSON.parse(input.payload.body);
    return unique(findCwaAlerts(parsed).flatMap((row) => {
      const title = clean(String(row.headline ?? row.title ?? row.event ?? ""));
      if (!title) return [];
      const url = absoluteUrl(String(row.web ?? input.source.url), input.source.url);
      const publishedAt = isoDate(String(row.sent ?? row.effective ?? row.issueTime ?? ""));
      return [item(title, url, { publishedAt })];
    }));
  }
  return parseState(input, "#Typhoon, .Typhoon, main, #content, body");
}

function findCwaAlerts(value: unknown): JsonRecord[] {
  if (Array.isArray(value)) return value.flatMap(findCwaAlerts);
  if (!value || typeof value !== "object") return [];
  const row = value as JsonRecord;
  const nested = Object.values(row).flatMap(findCwaAlerts);
  return row.headline || row.event ? [row, ...nested] : nested;
}

export function parseCwaQuake(input: CollectorParseInput) {
  const $ = document(input.payload.body);
  const results = $(".earthquakeInfoBox, .eq-box, table tbody tr").map((_, node) => {
    const row = $(node);
    const anchor = row.find("a").first();
    const title = clean(row.find(".title, h3, h4").first().text() || anchor.text() || row.text());
    const publishedAt = isoDate(row.find("time").attr("datetime") || row.find("time, .date").first().text() || row.text());
    return title ? item(title, absoluteUrl(anchor.attr("href"), input.source.url), { publishedAt }) : null;
  }).get().filter((value) => value !== null);
  return unique(results);
}

export function parseTaiwanTourismEvents(input: CollectorParseInput) {
  const $ = document(input.payload.body);
  const results = $("a.columnBlock-title").map((_, node) => {
    const anchor = $(node);
    const title = clean(anchor.text());
    const context = clean(anchor.closest("li, .columnBlock").text());
    return item(title, absoluteUrl(anchor.attr("href"), input.source.url), eventDates(context));
  }).get();
  return unique(results);
}

export function parseTaiwanNiaNews(input: CollectorParseInput) {
  const $ = document(input.payload.body);
  const results = $(".list li a, ul.list li a").map((_, node) => {
    const anchor = $(node);
    const title = clean(anchor.clone().find("time").remove().end().text());
    const publishedAt = isoDate(anchor.find("time").attr("datetime") || anchor.find("time").text());
    return item(title, absoluteUrl(anchor.attr("href"), input.source.url), { publishedAt });
  }).get();
  return unique(results);
}
