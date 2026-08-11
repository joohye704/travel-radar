import { load } from "cheerio";
import type { CollectorParseInput } from "../types";
import { absoluteUrl, clean, document, eventDates, isoDate, item, unique } from "./shared";

export function parseTmdWarning(input: CollectorParseInput) {
  const $ = document(input.payload.body);
  const results = $(".link-list").map((_, node) => {
    const row = $(node);
    const anchor = row.find(".link-list-title a, a").first();
    const title = clean(anchor.text());
    return item(title, absoluteUrl(anchor.attr("href"), input.source.url), {
      publishedAt: isoDate(row.find("time").attr("datetime") || row.find("time, .date").first().text() || row.text()),
      eventType: "weather",
      region: "Thailand",
      details: { region: "Thailand", warning: title },
    });
  }).get();
  return unique(results);
}

export function parseTatEvents(input: CollectorParseInput) {
  if (input.payload.body.trimStart().startsWith("<?xml")) {
    const $ = load(input.payload.body, { xmlMode: true });
    const results = $("channel > item").map((_, node) => {
      const row = $(node);
      const title = clean(row.find("title").first().text());
      const url = clean(row.find("link").first().text()) || input.source.url;
      const publishedAt = isoDate(row.find("pubDate").first().text());
      return title ? item(title, absoluteUrl(url, input.source.url), {
        publishedAt,
        eventType: "festival",
      }) : null;
    }).get().filter((value) => value !== null);
    return unique(results).slice(0, 30);
  }
  const $ = document(input.payload.body);
  const results = $("a[href*='/Event-and-Festival/'], a[href*='/event/'], .event-card a").map((_, node) => {
    const anchor = $(node);
    const title = clean(anchor.find("h2, h3, h4, .title").first().text() || anchor.text());
    return item(title, absoluteUrl(anchor.attr("href"), input.source.url), { ...eventDates(clean(anchor.closest("article, li, .event-card, div").text())), eventType: "festival" });
  }).get();
  return unique(results);
}

export function parseTatNews(input: CollectorParseInput) {
  const $ = document(input.payload.body);
  const results = $("a[href*='tatnews.org'], .news-card a").map((_, node) => {
    const anchor = $(node);
    const title = clean(anchor.find("h2, h3, h4, .title").first().text() || anchor.text());
    return item(title, absoluteUrl(anchor.attr("href"), input.source.url), {
      publishedAt: isoDate(anchor.find("time").attr("datetime") || anchor.find("time, .date").first().text() || anchor.text()),
    });
  }).get();
  return unique(results);
}
